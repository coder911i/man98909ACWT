const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H6.9 — payment reconciliation.
 *
 * The question is not "what payments exist" but "is the money we took the same as
 * the money we think we took". These tests pin the three ways that goes wrong.
 */

const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const support = { id: 'sup-1', email: 's@example.com', name: 'S', phone: null, role: 'SUPPORT' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, support].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

const dayAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

beforeEach(() => {
  mockModels.__reset();
  mockModels.Payment.findMany = jest.fn(async () => []);
  mockModels.Order.findMany = jest.fn(async () => []);
});

describe('payment reconciliation (PRD H6.9)', () => {
  it('requires an admin — support cannot see the money', async () => {
    await request(app).get('/api/v1/payments/admin/reconciliation').expect(401);
    await request(app).get('/api/v1/payments/admin/reconciliation').set(as(support)).expect(403);
  });

  it('reports zero difference when the books agree', async () => {
    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o1', total: '1000.00', status: 'delivered', paymentMethod: 'payu', createdAt: dayAgo(1) }
    ]);
    mockModels.Payment.findMany = jest.fn(async () => [
      { id: 'p1', orderId: 'o1', payuTxnId: 'T1', amount: '1000.00', status: 'captured', createdAt: dayAgo(1) }
    ]);

    const res = await request(app)
      .get('/api/v1/payments/admin/reconciliation')
      .set(as(admin))
      .expect(200);

    expect(res.body.data.difference).toBe(0);
    expect(res.body.data.discrepancyCount).toBe(0);
  });

  it('flags money taken with no goods given', async () => {
    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o2', total: '500.00', status: 'cancelled', paymentMethod: 'payu', createdAt: dayAgo(2) }
    ]);
    mockModels.Payment.findMany = jest.fn(async () => [
      { id: 'p2', orderId: 'o2', payuTxnId: 'T2', amount: '500.00', status: 'captured', createdAt: dayAgo(2) }
    ]);

    const res = await request(app)
      .get('/api/v1/payments/admin/reconciliation')
      .set(as(admin))
      .expect(200);

    const kinds = res.body.data.discrepancies.map((d) => d.kind);
    expect(kinds).toContain('money-without-goods');
  });

  it('flags goods given with no payment behind them', async () => {
    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o3', total: '700.00', status: 'delivered', paymentMethod: 'payu', createdAt: dayAgo(3) }
    ]);
    mockModels.Payment.findMany = jest.fn(async () => []);

    const res = await request(app)
      .get('/api/v1/payments/admin/reconciliation')
      .set(as(admin))
      .expect(200);

    const kinds = res.body.data.discrepancies.map((d) => d.kind);
    expect(kinds).toContain('goods-without-money');
  });

  it('does not flag a COD order for having no PayU payment', async () => {
    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o4', total: '800.00', status: 'delivered', paymentMethod: 'cod', createdAt: dayAgo(4) }
    ]);
    mockModels.Payment.findMany = jest.fn(async () => []);

    const res = await request(app)
      .get('/api/v1/payments/admin/reconciliation')
      .set(as(admin))
      .expect(200);

    // Cash is collected by the courier, not by PayU — there is nothing to match.
    const kinds = res.body.data.discrepancies.map((d) => d.kind);
    expect(kinds).not.toContain('goods-without-money');
  });

  it('flags a refund that the order has not caught up with', async () => {
    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o5', total: '300.00', status: 'delivered', paymentMethod: 'payu', createdAt: dayAgo(5) }
    ]);
    mockModels.Payment.findMany = jest.fn(async () => [
      { id: 'p5', orderId: 'o5', payuTxnId: 'T5', amount: '300.00', status: 'refunded', createdAt: dayAgo(5) }
    ]);

    const res = await request(app)
      .get('/api/v1/payments/admin/reconciliation')
      .set(as(admin))
      .expect(200);

    const kinds = res.body.data.discrepancies.map((d) => d.kind);
    expect(kinds).toContain('refund-not-reflected');
  });

  it('clamps the window', async () => {
    const res = await request(app)
      .get('/api/v1/payments/admin/reconciliation?days=9999')
      .set(as(admin))
      .expect(200);
    expect(res.body.data.window).toBeLessThanOrEqual(365);
  });
});
