const { prisma, Order, User, ReturnRequest, Review, Payment, Cart } = require('../models');

/**
 * Business KPIs for the admin (PRD H10).
 *
 * Everything here is computed from data we already store. Two of the PRD's KPIs
 * cannot be answered from our own tables and are reported as `null` with a reason
 * rather than guessed:
 *
 *  - Visitors: only GA4 knows who arrived. Inventing a number from order counts
 *    would produce a conversion rate that looks real and is not.
 *  - Cart abandonment: we do not yet persist "a cart that was viewed and left",
 *    only carts that exist. That needs a client event (see the note on B2).
 *
 * A KPI that is honestly missing is worth more than a plausible fiction.
 */

const DAY = 24 * 60 * 60 * 1000;

const round = (n, places = 2) => {
  const f = 10 ** places;
  return Math.round((Number(n) + Number.EPSILON) * f) / f;
};

const rangeFrom = (days) => {
  const safe = Math.min(Math.max(Number(days) || 30, 1), 365);
  return { days: safe, since: new Date(Date.now() - safe * DAY) };
};

const kpiReport = async ({ days = 30 } = {}) => {
  const { days: window, since } = rangeFrom(days);

  const paidStatuses = ['paid', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

  const [orders, users, returns, reviews, payments, abandonedCarts, viewedCarts] = await Promise.all([
    Order.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, userId: true, total: true, status: true, createdAt: true }
    }),
    User.findMany({ select: { id: true, createdAt: true } }),
    ReturnRequest.findMany({ where: { createdAt: { gte: since } }, select: { id: true, status: true } }),
    Review.findMany({ where: { createdAt: { gte: since } }, select: { rating: true } }),
    Payment.findMany({ where: { createdAt: { gte: since } }, select: { status: true, amount: true } }),
    // PRD H10.3 - a cart is abandoned when it was looked at in the window, still
    // holds something, and never converted.
    Cart.count({
      where: {
        lastViewedAt: { gte: since },
        convertedAt: null,
        items: { some: {} }
      }
    }),
    // The denominator: every cart looked at in the window.
    Cart.count({ where: { lastViewedAt: { gte: since } } })
  ]);

  const completed = orders.filter((o) => o.status !== 'cancelled');
  const revenue = completed.reduce((sum, o) => sum + Number(o.total || 0), 0);

  // AOV: average order value across orders that were not cancelled.
  const aov = completed.length ? round(revenue / completed.length) : 0;

  // Repeat rate: customers with more than one non-cancelled order, over customers
  // who ordered at all. Guests have no userId, so they are counted once each and
  // cannot be repeat customers - which is the truth about guest checkout.
  const byCustomer = new Map();
  for (const order of completed) {
    if (!order.userId) continue;
    byCustomer.set(order.userId, (byCustomer.get(order.userId) || 0) + 1);
  }
  const customers = byCustomer.size;
  const repeatCustomers = [...byCustomer.values()].filter((n) => n > 1).length;
  const repeatRate = customers ? round((repeatCustomers / customers) * 100) : 0;

  // Payment success rate: successful payments over all payment attempts.
  const attempts = payments.length;
  const succeeded = payments.filter((p) => ['success', 'captured', 'paid'].includes(String(p.status).toLowerCase())).length;
  const paymentSuccessRate = attempts ? round((succeeded / attempts) * 100) : null;

  // Return rate: returns raised over delivered orders.
  const delivered = orders.filter((o) => o.status === 'delivered').length;
  const returnRate = delivered ? round((returns.length / delivered) * 100) : null;

  // Satisfaction: average review rating, and how many reviews backed it.
  const ratingSum = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
  const satisfaction = reviews.length ? round(ratingSum / reviews.length, 1) : null;

  return {
    window,
    since: since.toISOString(),
    revenue: round(revenue),
    orders: orders.length,
    completedOrders: completed.length,
    cancelledOrders: orders.filter((o) => o.status === 'cancelled').length,
    aov,
    repeatRate,
    repeatCustomers,
    customers,
    paymentSuccessRate,
    paymentAttempts: attempts,
    returnRate,
    returns: returns.length,
    satisfaction,
    reviewCount: reviews.length,
    newCustomers: users.filter((u) => new Date(u.createdAt) >= since).length,

    // Reported as unavailable, with the reason, rather than invented.
    // PRD H10.3. Null (not zero) when nothing was viewed: "no carts viewed" and
    // "no carts abandoned" are different facts and a zero would merge them.
    cartAbandonment: viewedCarts ? round((abandonedCarts / viewedCarts) * 100) : null,
    abandonedCarts,
    viewedCarts,

    visitors: null,
    visitorsNote: 'Only GA4 knows visitor counts; connect REACT_APP_GA4_ID and read it there.',
    conversionRate: null,
    conversionRateNote: 'Needs a visitor count, which is GA4-only.'
  };
};

module.exports = { kpiReport };
