const config = require('../config/env');

class CouponError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const normalizeCode = (code) => (code || '').toString().trim().toUpperCase();

/**
 * Resolve a coupon by code and compute its discount against already-priced
 * line items — without mutating anything, so this is safe to use both for a
 * checkout preview and from inside the order-creation transaction.
 *
 * `client` is either the plain `prisma` client (preview) or a `tx` client
 * (inside a transaction) — both expose `.coupon.findUnique`.
 * `lineItems` = [{ productId, categoryId, lineTotal }]
 */
const resolveCouponDiscount = async (client, code, lineItems, { user } = {}) => {
  const coupon = await client.coupon.findUnique({
    where: { code: normalizeCode(code) },
    include: { categories: true, products: true }
  });

  if (!coupon) {
    throw new CouponError(`Coupon '${code}' not found`, 404);
  }
  if (!coupon.isActive) {
    throw new CouponError('This coupon is no longer active', 400);
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    throw new CouponError('This coupon has expired', 400);
  }
  // Login rewards need a signed-in customer - and, while the OTP step is switched on,
  // one whose phone has been verified by OTP.
  if (coupon.requiresLogin) {
    if (!user) {
      throw new CouponError('Please log in to use this coupon', 401);
    }
    if (config.PHONE_OTP_REQUIRED && user.phoneVerified === false) {
      throw new CouponError('Please log in again and verify your mobile number to use this coupon', 403);
    }
  }
  if (coupon.isSingleUse && coupon.usedCount > 0) {
    throw new CouponError('This coupon has already been used and is no longer valid', 400);
  }

  // A first-order coupon is per customer, not global: usedCount counts every
  // redemption by everyone, so it cannot answer this. The check is whether this
  // customer has ever placed an order that was not cancelled.
  if (coupon.firstOrderOnly) {
    if (!user) {
      throw new CouponError('Please log in to use this coupon', 401);
    }
    const priorOrders = await client.order.count({
      where: { userId: user.id, status: { not: 'cancelled' } }
    });
    if (priorOrders > 0) {
      throw new CouponError('This coupon is only valid on your first order', 400);
    }
  }

  const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);

  if (Number(coupon.minOrderAmount) > 0 && subtotal < Number(coupon.minOrderAmount)) {
    throw new CouponError(
      `This coupon requires a minimum order amount of ₹${Number(coupon.minOrderAmount).toFixed(2)}`,
      400
    );
  }

  const categoryIds = new Set(coupon.categories.map((c) => c.id));
  const productIds = new Set(coupon.products.map((p) => p.id));

  let eligibleSubtotal = 0;
  for (const item of lineItems) {
    let eligible = false;
    if (coupon.applicability === 'all') {
      eligible = true;
    } else if (coupon.applicability === 'category') {
      eligible = categoryIds.has(item.categoryId);
    } else if (coupon.applicability === 'product') {
      eligible = productIds.has(item.productId);
    }

    if (eligible) {
      eligibleSubtotal += item.lineTotal;
    }
  }

  if (eligibleSubtotal <= 0) {
    throw new CouponError('This coupon is not applicable to the items in your order', 400);
  }

  let discountAmount;
  if (coupon.discountType === 'percentage') {
    discountAmount = eligibleSubtotal * (Number(coupon.discountValue) / 100);
    if (coupon.maxDiscountAmount != null) {
      discountAmount = Math.min(discountAmount, Number(coupon.maxDiscountAmount));
    }
  } else {
    discountAmount = Math.min(Number(coupon.discountValue), eligibleSubtotal);
  }

  // Never let rounding push the discount above what's actually eligible.
  discountAmount = Math.min(Math.round(discountAmount * 100) / 100, eligibleSubtotal);

  return { coupon, discountAmount, eligibleSubtotal, subtotal };
};

/**
 * Atomically mark a coupon as redeemed. For a single-use coupon this is
 * guarded with a conditional update (`usedCount: 0` in the WHERE clause) so
 * two concurrent orders can't both "win" the same one-time code — whichever
 * transaction commits first wins, the other's update matches zero rows and
 * is rejected.
 */
const consumeCoupon = async (tx, coupon) => {
  const result = await tx.coupon.updateMany({
    where: {
      id: coupon.id,
      ...(coupon.isSingleUse ? { usedCount: 0 } : {})
    },
    data: { usedCount: { increment: 1 } }
  });

  if (result.count === 0) {
    throw new CouponError('This coupon has already been used and is no longer valid', 400);
  }
};

module.exports = { CouponError, normalizeCode, resolveCouponDiscount, consumeCoupon };
