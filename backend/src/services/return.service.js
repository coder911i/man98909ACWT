const { prisma, Order, OrderItem, Product, ReturnRequest, AuditLog } = require('../models');
const { buildAuditData } = require('./audit.service');

/**
 * The 7-day return window comes from the published refund policy
 * (frontend/src/pages/Refund-Policy/refund-Policy.js), not from the PRD — the PRD
 * describes the workflow but never states the rules. Source of record:
 * docs/WEBSITE_POLICY_AUDIT.md.
 */
const RETURN_WINDOW_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Statuses that mean "a request is already in flight for this order".
const OPEN_STATUSES = ['requested', 'approved', 'restocked'];

/**
 * Can this order still be returned?
 *
 * Returns { eligible, reason }. Every branch states why, so the customer gets a
 * real explanation instead of a generic refusal.
 */
const checkEligibility = (order, now = new Date()) => {
  if (!order) return { eligible: false, reason: 'Order not found.' };

  if (order.status === 'cancelled') {
    return { eligible: false, reason: 'A cancelled order is refunded through cancellation, not a return.' };
  }

  if (order.status !== 'delivered') {
    return { eligible: false, reason: 'Only a delivered order can be returned.' };
  }

  if (!order.deliveredAt) {
    // Without a delivery timestamp the window cannot be measured. Refusing here
    // is deliberate: guessing a date could wrongly accept or reject a claim.
    return { eligible: false, reason: 'The delivery date for this order is not recorded, so the return window cannot be checked. Please contact support.' };
  }

  const delivered = new Date(order.deliveredAt);
  const elapsedMs = now.getTime() - delivered.getTime();

  if (elapsedMs < 0) {
    return { eligible: false, reason: 'The delivery date is in the future; please contact support.' };
  }

  const windowMs = RETURN_WINDOW_DAYS * MS_PER_DAY;
  if (elapsedMs > windowMs) {
    const days = Math.floor(elapsedMs / MS_PER_DAY);
    return {
      eligible: false,
      reason: `The ${RETURN_WINDOW_DAYS}-day return window closed ${days - RETURN_WINDOW_DAYS} day(s) ago.`
    };
  }

  return { eligible: true, reason: null, daysRemaining: Math.ceil((windowMs - elapsedMs) / MS_PER_DAY) };
};

/** True when an open request already exists for this order. */
const hasOpenRequest = async (orderId) => {
  const existing = await ReturnRequest.findFirst({
    where: { orderId, status: { in: OPEN_STATUSES } },
    select: { id: true }
  });
  return Boolean(existing);
};

/**
 * Puts the returned units back into stock, through the same audited path the
 * admin inventory screen uses: one transaction, and an audit row in it.
 */
const restockOrderItems = async (order, actor, req) => {
  const items = await OrderItem.findMany({
    where: { orderId: order.id },
    select: { productId: true, quantity: true }
  });

  if (items.length === 0) return { restocked: 0, products: [] };

  const current = await Product.findMany({
    where: { id: { in: items.map((item) => item.productId) } },
    select: { id: true, name: true, stockQuantity: true }
  });
  const before = new Map(current.map((row) => [row.id, row]));

  const changes = items.map((item) => ({
    productId: item.productId,
    name: before.get(item.productId) ? before.get(item.productId).name : null,
    from: before.get(item.productId) ? before.get(item.productId).stockQuantity : null,
    to: (before.get(item.productId) ? before.get(item.productId).stockQuantity : 0) + item.quantity
  }));

  await prisma.$transaction([
    ...changes.map((change) =>
      Product.update({
        where: { id: change.productId },
        data: { stockQuantity: change.to }
      })
    ),
    AuditLog.create({
      data: buildAuditData({
        actor,
        action: 'return.restock',
        entityType: 'order',
        entityId: order.id,
        metadata: { count: changes.length, changes },
        req
      })
    })
  ]);

  return { restocked: changes.length, products: changes };
};

module.exports = {
  RETURN_WINDOW_DAYS,
  OPEN_STATUSES,
  checkEligibility,
  hasOpenRequest,
  restockOrderItems
};
