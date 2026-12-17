const { prisma, Payment, Order } = require('../models');

/**
 * Payment reconciliation (PRD H6.9).
 *
 * The question an owner actually asks is not "what payments exist" but "is the
 * money we took the same as the money we think we took". So this compares three
 * things per window:
 *
 *   - what PayU says was captured (Payment rows with status captured/refunded)
 *   - what the orders say was paid (orders in a paid-ish status)
 *   - the gap between them, which is the only list anyone needs to act on
 *
 * A payment is flagged when:
 *   captured  - but the order is cancelled or still pending  (took money, gave nothing)
 *   paid      - but no captured payment row                  (gave goods, no money)
 *   refunded  - but the order still shows paid               (refund not reflected)
 */

const DAY = 24 * 60 * 60 * 1000;

const PAID_ORDER_STATUSES = ['paid', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
const CAPTURED_PAYMENT_STATUSES = ['captured', 'refunded'];

const round = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const reconcile = async ({ days = 30 } = {}) => {
  const window = Math.min(Math.max(Number(days) || 30, 1), 365);
  const since = new Date(Date.now() - window * DAY);

  const [payments, orders] = await Promise.all([
    Payment.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, orderId: true, payuTxnId: true, amount: true, status: true, createdAt: true }
    }),
    Order.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, total: true, status: true, paymentMethod: true, createdAt: true }
    })
  ]);

  const orderById = new Map(orders.map((o) => [o.id, o]));
  const paymentByOrderId = new Map(payments.map((p) => [p.orderId, p]));

  const captured = payments.filter((p) => CAPTURED_PAYMENT_STATUSES.includes(String(p.status)));
  const capturedTotal = round(captured.reduce((sum, p) => sum + Number(p.amount || 0), 0));

  const paidOrders = orders.filter((o) => PAID_ORDER_STATUSES.includes(o.status));
  const paidTotal = round(paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0));

  const discrepancies = [];

  for (const payment of captured) {
    const order = orderById.get(payment.orderId);

    if (!order) {
      discrepancies.push({
        kind: 'payment-without-order',
        orderId: payment.orderId,
        payuTxnId: payment.payuTxnId,
        amount: Number(payment.amount),
        note: 'A captured payment has no order in this window.'
      });
      continue;
    }

    // Money taken, but the order is cancelled or never advanced.
    if (['cancelled', 'pending'].includes(order.status) && payment.status === 'captured') {
      discrepancies.push({
        kind: 'money-without-goods',
        orderId: order.id,
        payuTxnId: payment.payuTxnId,
        amount: Number(payment.amount),
        note: `Captured, but the order is "${order.status}".`
      });
    }

    // Refund recorded, but the order still reads as paid.
    if (payment.status === 'refunded' && PAID_ORDER_STATUSES.includes(order.status)) {
      discrepancies.push({
        kind: 'refund-not-reflected',
        orderId: order.id,
        payuTxnId: payment.payuTxnId,
        amount: Number(payment.amount),
        note: 'Payment is refunded but the order still shows as paid.'
      });
    }
  }

  // Goods handed over with no captured payment behind them. COD orders are
  // excluded on purpose: cash is collected by the courier, not by PayU.
  for (const order of paidOrders) {
    if (order.paymentMethod === 'cod') continue;
    if (!paymentByOrderId.has(order.id)) {
      discrepancies.push({
        kind: 'goods-without-money',
        orderId: order.id,
        payuTxnId: null,
        amount: Number(order.total),
        note: 'Order is paid but there is no payment record for it.'
      });
    }
  }

  return {
    window,
    since: since.toISOString(),
    payments: payments.length,
    capturedPayments: captured.length,
    capturedTotal,
    paidOrders: paidOrders.length,
    paidTotal,
    // The number to explain. Zero is a good day.
    difference: round(capturedTotal - paidTotal),
    discrepancyCount: discrepancies.length,
    discrepancies: discrepancies.slice(0, 200),
    truncated: discrepancies.length > 200
  };
};

module.exports = { reconcile };
