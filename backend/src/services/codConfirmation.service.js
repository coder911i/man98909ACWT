const { Order, OrderTracking } = require('../models');
const notificationService = require('./notification.service');
const { SelfServiceError } = require('./orderSelfService');

const TOKEN_RE = /^[0-9a-f]{48}$/;

const loadByToken = async (token) => {
  if (!TOKEN_RE.test(String(token || ''))) throw new SelfServiceError('This confirmation link is not valid', 404);
  const order = await Order.findFirst({
    where: { codConfirmToken: token },
    include: { orderItems: true, address: { select: { fullName: true, city: true, state: true, pincode: true } } }
  });
  if (!order || order.paymentMethod !== 'cod') throw new SelfServiceError('This confirmation link is not valid', 404);
  return order;
};

/** What the confirmation page shows: enough to recognise the order, nothing private. */
const view = (order) => ({
  orderNumber: order.orderNumber,
  status: order.status,
  confirmed: Boolean(order.codConfirmedAt),
  cancelled: order.status === 'cancelled',
  total: Number(order.total),
  advanceAmount: Number(order.advanceAmount),
  payOnDelivery: Number(order.total) - Number(order.advanceAmount),
  estimatedDeliveryFrom: order.estimatedDeliveryFrom,
  estimatedDeliveryTo: order.estimatedDeliveryTo,
  customerName: order.address ? String(order.address.fullName).split(' ')[0] : null,
  deliverTo: order.address ? `${order.address.city}, ${order.address.state} - ${order.address.pincode}` : null,
  items: order.orderItems.map((i) => ({ name: i.productName, quantity: i.quantity, lineTotal: Number(i.lineTotal) }))
});

const getConfirmation = async (token) => view(await loadByToken(token));

/**
 * One-click confirmation of a COD order. Safe to open twice (it stays confirmed), and it refuses
 * an order that was cancelled or has already been delivered.
 */
const confirmCodOrder = async (token) => {
  const order = await loadByToken(token);

  if (order.status === 'cancelled') throw new SelfServiceError('This order was cancelled, so it cannot be confirmed.', 409);
  if (order.status === 'delivered') throw new SelfServiceError('This order has already been delivered.', 409);
  if (order.codConfirmedAt) return view(order);

  // Conditional update: two quick clicks confirm once, and only one of them records the event.
  const result = await Order.updateMany({
    where: { id: order.id, codConfirmedAt: null, status: { in: ['pending', 'paid', 'packed', 'shipped'] } },
    data: { codConfirmedAt: new Date() }
  });
  if (result.count > 0) {
    await OrderTracking.create({ data: { orderId: order.id, statusLabel: 'COD Order Confirmed by Customer', courierName: null, awbNumber: null } });
    notificationService
      .notifyOrderStatus(order.id, 'COD Order Confirmed by Customer')
      .catch((e) => console.error('[COD confirmation] notification failed:', e.message));
  }
  return view(await loadByToken(token));
};

module.exports = { getConfirmation, confirmCodOrder, TOKEN_RE };
