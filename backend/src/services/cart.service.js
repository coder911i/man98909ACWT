const models = require('../models');
const { prisma } = models;

// Read the delegates at call time, not at import time. Destructuring here would
// capture whatever the module looked like when this file loaded, which makes the
// service impossible to test with a swapped-in delegate.
const cartOf = () => models.Cart || prisma.cart;
const cartItemOf = () => models.CartItem || prisma.cartItem;

/**
 * Account cart.
 *
 * The guest cart lives in localStorage. On sign-in the client posts it here and
 * the server merges it into the account cart, so nothing added before signing in
 * is lost.
 *
 * Two rules shape the merge:
 *
 *  1. Same line means same product *and* the same option choices. Two 5 Mukhi
 *     beads with different bead sizes are two lines, not one.
 *  2. Quantities add, but never past available stock. Silently keeping a line the
 *     customer cannot buy is worse than capping it and saying so.
 */

const MAX_QUANTITY = 99;

/** Mirrors the client's line identity: productId + sorted choice ids. */
const lineKeyFor = (productId, choiceIds = []) => {
  const sorted = [...new Set((choiceIds || []).map(String))].sort();
  return `${productId}:${sorted.join(',')}`;
};

const choiceStringFor = (choiceIds = []) =>
  [...new Set((choiceIds || []).map(String))].sort().join(',');

const clampQuantity = (value, stock) => {
  const parsed = Number.parseInt(value, 10);
  const wanted = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  const ceiling = Number.isFinite(stock) && stock > 0 ? Math.min(stock, MAX_QUANTITY) : MAX_QUANTITY;
  return Math.max(1, Math.min(wanted, ceiling));
};

const ensureCart = async (userId) => {
  const existing = await cartOf().findUnique({ where: { userId } });
  if (existing) return existing;
  return cartOf().create({ data: { userId } });
};

/**
 * Merge a guest cart into the account cart.
 *
 * @param {string} userId
 * @param {Array<{productId: string, choiceIds?: string[], quantity?: number}>} guestItems
 * @returns {Promise<{ merged: number, capped: Array, dropped: Array, items: Array }>}
 */
const mergeGuestCart = async (userId, guestItems = []) => {
  const cart = await ensureCart(userId);

  const incoming = Array.isArray(guestItems) ? guestItems : [];
  if (incoming.length === 0) {
    const items = await cartItemOf().findMany({ where: { cartId: cart.id } });
    return { merged: 0, capped: [], dropped: [], items };
  }

  // One query for every product in the guest cart, so the loop does no I/O.
  const productIds = [...new Set(incoming.map((item) => String(item.productId || '')).filter(Boolean))];
  const products = await (models.Product || prisma.product).findMany({
    where: { id: { in: productIds } },
    select: { id: true, stockQuantity: true, status: true }
  });
  const stockById = new Map(products.map((p) => [p.id, p]));

  const existing = await cartItemOf().findMany({ where: { cartId: cart.id } });
  const existingByKey = new Map(existing.map((row) => [row.lineKey, row]));

  const capped = [];
  const dropped = [];
  let merged = 0;

  for (const item of incoming) {
    const productId = String(item.productId || '');
    if (!productId) continue;

    const product = stockById.get(productId);
    // A product that was deleted, or is no longer sellable, cannot be merged.
    if (!product || product.status === 'draft' || product.status === 'hidden') {
      dropped.push({ productId, reason: 'unavailable' });
      continue;
    }

    const choiceIds = choiceStringFor(item.choiceIds);
    const lineKey = lineKeyFor(productId, item.choiceIds);
    const current = existingByKey.get(lineKey);

    const wanted = (current ? current.quantity : 0) + (Number(item.quantity) || 1);
    const quantity = clampQuantity(wanted, product.stockQuantity);

    if (quantity < wanted) {
      capped.push({ productId, lineKey, requested: wanted, kept: quantity, reason: 'stock' });
    }

    if (current) {
      await cartItemOf().update({ where: { id: current.id }, data: { quantity } });
    } else {
      await cartItemOf().create({
        data: { cartId: cart.id, productId, choiceIds, lineKey, quantity }
      });
    }

    merged += 1;
  }

  const items = await cartItemOf().findMany({ where: { cartId: cart.id } });
  return { merged, capped, dropped, items };
};

/** Read the account cart. */
const getCart = async (userId) => {
  const cart = await cartOf().findUnique({ where: { userId } });
  if (!cart) return { items: [] };
  const items = await cartItemOf().findMany({ where: { cartId: cart.id } });
  return { items };
};

/** Replace the account cart with the given lines. Used after an edit. */
const replaceCart = async (userId, lines = []) => {
  const cart = await ensureCart(userId);
  await cartItemOf().deleteMany({ where: { cartId: cart.id } });

  for (const line of Array.isArray(lines) ? lines : []) {
    const productId = String(line.productId || '');
    if (!productId) continue;
    const choiceIds = choiceStringFor(line.choiceIds);
    await cartItemOf().create({
      data: {
        cartId: cart.id,
        productId,
        choiceIds,
        lineKey: lineKeyFor(productId, line.choiceIds),
        quantity: clampQuantity(line.quantity)
      }
    });
  }

  const items = await cartItemOf().findMany({ where: { cartId: cart.id } });
  return { items };
};

/**
 * PRD H10.3 - record that the cart page was opened.
 *
 * Best-effort by design: a failure here must never stop a customer from seeing
 * their cart. The write is only interesting to the KPI, not to the shopper.
 */
const markViewed = async (userId) => {
  try {
    const models = require('../models');
    const Cart = models.Cart || models.prisma.cart;
    await Cart.updateMany({
      where: { userId },
      data: { lastViewedAt: new Date() }
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * PRD H10.3 - a cart that produced an order is not abandoned.
 *
 * Called when an order is placed from the cart. Clears the view signal by setting
 * convertedAt, so the KPI's "viewed and never converted" query stops counting it.
 */
const markConverted = async (userId) => {
  try {
    const models = require('../models');
    const Cart = models.Cart || models.prisma.cart;
    await Cart.updateMany({
      where: { userId },
      data: { convertedAt: new Date() }
    });
    return true;
  } catch {
    return false;
  }
};

module.exports = {
  lineKeyFor,
  choiceStringFor,
  clampQuantity,
  mergeGuestCart,
  getCart,
  replaceCart,
  markViewed,
  markConverted,
  MAX_QUANTITY
};
