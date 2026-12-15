const { prisma, Order, OrderTracking, Address } = require('../models');
const notificationService = require('./notification.service');
const { lookupPincode } = require('./pincode.service');
const { getCheckoutSettings } = require('./settings.service');
const { checkDelivery } = require('./delivery.service');

class SelfServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 330 * 60 * 1000;
const MAX_DAYS_AHEAD = 14;

// Until the admin pushes the order to Shiprocket nothing has left the
// warehouse, so the customer can still change or cancel it.
const isBeforeDispatch = (order) =>
  ['pending', 'paid'].includes(order.status) && !order.shiprocketOrderId && !order.awbCode;

// A delivery preference can be changed any time before the parcel is delivered.
const canReschedule = (order) => !['delivered', 'cancelled'].includes(order.status);

/**
 * An order as the customer may see it: the one-click COD confirmation token is removed (it is
 * sent to their phone / email, and must never come back through the site, or confirming it would
 * prove nothing), and whether it has been confirmed is shown instead.
 */
const publicOrder = (order) => {
  if (!order) return order;
  const { codConfirmToken, ...rest } = order;
  return { ...rest, codConfirmed: Boolean(order.codConfirmedAt) };
};

/** Adds the three booleans the account page uses to decide which buttons to show. */
const withActions = (order) => ({
  ...publicOrder(order),
  canCancel: isBeforeDispatch(order),
  canEditAddress: isBeforeDispatch(order),
  canReschedule: canReschedule(order)
});

const trim = (value, max) => String(value == null ? '' : value).trim().slice(0, max);

const loadOwnedOrder = async (userId, orderId) => {
  const order = await Order.findFirst({
    where: { id: orderId, userId },
    include: { orderItems: true, address: true }
  });
  if (!order) throw new SelfServiceError('Order not found', 404);
  return order;
};

const record = async (orderId, statusLabel) => {
  await OrderTracking.create({ data: { orderId, statusLabel, courierName: null, awbNumber: null } });
  // Fire-and-forget: notifies the customer and the admin, never blocks the request.
  notificationService
    .notifyOrderStatus(orderId, statusLabel)
    .catch((e) => console.error('[Order self-service] status email failed:', e.message));
};

/**
 * "YYYY-MM-DD" -> the preferred delivery day, or throws. Must be between
 * tomorrow and 14 days out (IST), so nobody books a date in the past or years away.
 */
const parsePreferredDate = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) throw new SelfServiceError('Please choose a valid delivery date');

  const [, y, m, d] = match.map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  if (day.getUTCMonth() !== m - 1) throw new SelfServiceError('Please choose a valid delivery date');

  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const today = Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate());
  const diffDays = Math.round((day.getTime() - today) / DAY_MS);
  if (diffDays < 1 || diffDays > MAX_DAYS_AHEAD) {
    throw new SelfServiceError(`Choose a delivery date from tomorrow up to ${MAX_DAYS_AHEAD} days ahead`);
  }
  return day;
};

const formatDay = (date) =>
  date.toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Cancel an order that hasn't been dispatched. Puts the stock (and a used
 * coupon) back, and flags paid online orders for a refund.
 */
const cancelOrder = async (userId, orderId, reason) => {
  const order = await loadOwnedOrder(userId, orderId);

  if (order.status === 'cancelled') throw new SelfServiceError('This order is already cancelled', 409);
  if (!isBeforeDispatch(order)) {
    throw new SelfServiceError('This order has already been dispatched, so it can no longer be cancelled. Please contact support.', 409);
  }

  // Paid online - in full, or just the advance on a COD order - so money has to go back.
  const refundRequired = order.status === 'paid' && (order.paymentMethod === 'payu' || Number(order.advanceAmount) > 0);

  await prisma.$transaction(async (tx) => {
    // Conditional update: if the admin dispatches it at the same moment, one of the two loses.
    const result = await tx.order.updateMany({
      where: { id: order.id, status: { in: ['pending', 'paid'] }, shiprocketOrderId: null },
      data: { status: 'cancelled', cancelledAt: new Date(), cancelReason: trim(reason, 300) || null, refundRequired }
    });
    if (result.count === 0) {
      throw new SelfServiceError('This order has just been dispatched and can no longer be cancelled.', 409);
    }

    for (const item of order.orderItems) {
      await tx.product.update({ where: { id: item.productId }, data: { stockQuantity: { increment: item.quantity } } });
    }
    if (order.couponId) {
      await tx.coupon.updateMany({ where: { id: order.couponId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
    }
  });

  await record(order.id, refundRequired ? 'Order Cancelled by Customer (Refund Due)' : 'Order Cancelled by Customer');

  return withActions(await Order.findUnique({ where: { id: order.id }, include: { orderItems: true, address: true } }));
};

/**
 * Replace the delivery address on an undispatched order. A new address row is
 * created and the order re-pointed to it, so the customer's saved address (and
 * any other order using it) is left untouched.
 */
const updateOrderAddress = async (userId, orderId, input) => {
  const order = await loadOwnedOrder(userId, orderId);

  if (!isBeforeDispatch(order)) {
    throw new SelfServiceError('This order has already been dispatched, so the address can no longer be changed. Please contact support.', 409);
  }

  const fields = {
    fullName: trim(input.fullName, 150),
    phone: trim(input.phone, 20),
    line1: trim(input.line1, 255),
    city: trim(input.city, 100),
    state: trim(input.state, 100),
    pincode: trim(input.pincode, 10)
  };
  if (Object.values(fields).some((v) => !v)) {
    throw new SelfServiceError('Please fill in name, phone, address, city, state and PIN code');
  }
  if (!/^\+?[0-9\s-]{10,16}$/.test(fields.phone)) throw new SelfServiceError('Please enter a valid phone number');

  const pin = await lookupPincode(fields.pincode);
  if (pin.status === 'invalid') throw new SelfServiceError('This PIN code does not look right. Please check it.');

  // Same delivery rules as at checkout: a new address cannot be somewhere we do not deliver.
  const delivery = await checkDelivery(fields.pincode, await getCheckoutSettings(), { cod: order.paymentMethod === 'cod' });
  if (!delivery.serviceable) {
    throw new SelfServiceError(`Sorry, we cannot deliver to PIN code ${fields.pincode} yet. Please use a different address.`);
  }

  // street / area and landmark are optional; everything else is required
  const address = await Address.create({
    data: { userId, isDefault: false, ...fields, line2: trim(input.line2, 255) || null, landmark: trim(input.landmark, 150) || null }
  });

  // Re-check eligibility atomically: the order must still be undispatched.
  const result = await Order.updateMany({
    where: { id: order.id, status: { in: ['pending', 'paid'] }, shiprocketOrderId: null },
    data: { addressId: address.uuid }
  });
  if (result.count === 0) {
    await Address.delete({ where: { uuid: address.uuid } }).catch(() => {});
    throw new SelfServiceError('This order has just been dispatched, so the address can no longer be changed.', 409);
  }

  await record(order.id, 'Delivery Address Updated');
  return withActions(await Order.findUnique({ where: { id: order.id }, include: { orderItems: true, address: true } }));
};

/** Ask for a different delivery day (e.g. nobody will be home). */
const rescheduleDelivery = async (userId, orderId, input) => {
  const order = await loadOwnedOrder(userId, orderId);

  if (!canReschedule(order)) {
    throw new SelfServiceError(
      order.status === 'cancelled' ? 'A cancelled order cannot be rescheduled' : 'This order has already been delivered',
      409
    );
  }

  const day = parsePreferredDate(input.date);
  if (!day) throw new SelfServiceError('Please choose a delivery date');

  await Order.update({
    where: { id: order.id },
    data: { deliveryPreferredDate: day, deliveryNote: trim(input.note, 300) || null }
  });

  await record(order.id, `Delivery Rescheduled to ${formatDay(day)}`);
  return withActions(await Order.findUnique({ where: { id: order.id }, include: { orderItems: true, address: true } }));
};

module.exports = {
  SelfServiceError,
  isBeforeDispatch,
  canReschedule,
  publicOrder,
  withActions,
  parsePreferredDate,
  cancelOrder,
  updateOrderAddress,
  rescheduleDelivery
};
