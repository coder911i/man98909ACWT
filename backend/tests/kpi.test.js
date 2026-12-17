const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H10 — the admin KPI view.
 *
 * The important assertions are not just the arithmetic: two KPIs cannot be
 * answered from our own tables (visitors, cart abandonment) and must come back
 * null with a reason. A plausible invented number is worse than an honest gap.
 */

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};

const dayAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

describe('admin KPIs (PRD H10)', () => {
  beforeEach(() => {
    mockModels.__reset();

    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o1', userId: 'u1', total: '1000.00', status: 'delivered', createdAt: dayAgo(2) },
      { id: 'o2', userId: 'u1', total: '2000.00', status: 'delivered', createdAt: dayAgo(3) },
      { id: 'o3', userId: 'u2', total: '500.00', status: 'cancelled', createdAt: dayAgo(4) },
      { id: 'o4', userId: 'u3', total: '3000.00', status: 'shipped', createdAt: dayAgo(5) }
    ]);

    mockModels.User.findMany = jest.fn(async () => [
      { id: 'u1', createdAt: dayAgo(40) },
      { id: 'u2', createdAt: dayAgo(10) },
      { id: 'u3', createdAt: dayAgo(60) }
    ]);

    mockModels.ReturnRequest.findMany = jest.fn(async () => [{ id: 'r1', status: 'requested' }]);

    mockModels.Review.findMany = jest.fn(async () => [
      { rating: 5 }, { rating: 4 }, { rating: 3 }
    ]);

    // PRD H10.3: the abandonment KPI counts viewed and abandoned carts.
    mockModels.Cart.count = jest.fn(async () => 0);
    mockModels.Payment.findMany = jest.fn(async () => [
      { status: 'success', amount: '1000' },
      { status: 'success', amount: '2000' },
      { status: 'failed', amount: '500' },
      { status: 'failed', amount: '300' }
    ]);
  });

  it('requires an admin token', async () => {
    await request(app).get('/api/v1/admin/kpi').expect(401);
  });

  it('computes AOV from orders that were not cancelled', async () => {
    const res = await request(app).get('/api/v1/admin/kpi?days=30').set(asAdmin()).expect(200);
    const data = res.body.data;

    // Completed: o1 1000 + o2 2000 + o4 3000 = 6000 over 3 orders.
    expect(data.revenue).toBe(6000);
    expect(data.completedOrders).toBe(3);
    expect(data.cancelledOrders).toBe(1);
    expect(data.aov).toBe(2000);
  });

  it('counts a repeat customer once, not per order', async () => {
    const res = await request(app).get('/api/v1/admin/kpi').set(asAdmin()).expect(200);
    const data = res.body.data;

    // u1 ordered twice, u3 once => 2 customers, 1 repeat.
    expect(data.customers).toBe(2);
    expect(data.repeatCustomers).toBe(1);
    expect(data.repeatRate).toBe(50);
  });

  it('reports payment success rate from attempts', async () => {
    const res = await request(app).get('/api/v1/admin/kpi').set(asAdmin()).expect(200);
    const data = res.body.data;

    expect(data.paymentAttempts).toBe(4);
    expect(data.paymentSuccessRate).toBe(50);
  });

  it('reports satisfaction as the average rating', async () => {
    const res = await request(app).get('/api/v1/admin/kpi').set(asAdmin()).expect(200);
    const data = res.body.data;

    expect(data.satisfaction).toBe(4);
    expect(data.reviewCount).toBe(3);
  });

  it('returns null with a reason for the KPIs we cannot compute, never a guess', async () => {
    const res = await request(app).get('/api/v1/admin/kpi').set(asAdmin()).expect(200);
    const data = res.body.data;

    expect(data.visitors).toBeNull();
    expect(data.visitorsNote).toBeTruthy();
    expect(data.conversionRate).toBeNull();
    // PRD H10.3 is now computed, so with nothing viewed it is null (not zero) and
    // there is no "not available" note for it any more.
    expect(data.cartAbandonment).toBeNull();
    expect(data.viewedCarts).toBe(0);
  });

  it('clamps the window to a sane range', async () => {
    const res = await request(app).get('/api/v1/admin/kpi?days=9999').set(asAdmin()).expect(200);
    expect(res.body.data.window).toBeLessThanOrEqual(365);
  });

  it('does not divide by zero on an empty shop', async () => {
    mockModels.Order.findMany = jest.fn(async () => []);
    mockModels.Review.findMany = jest.fn(async () => []);
    mockModels.Payment.findMany = jest.fn(async () => []);
    mockModels.Cart.count = jest.fn(async () => 0);
    mockModels.ReturnRequest.findMany = jest.fn(async () => []);

    const res = await request(app).get('/api/v1/admin/kpi').set(asAdmin()).expect(200);
    const data = res.body.data;

    expect(data.aov).toBe(0);
    expect(data.repeatRate).toBe(0);
    expect(data.satisfaction).toBeNull();
    expect(data.paymentSuccessRate).toBeNull();
  });
});
