const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H9.4 — the support/operations role.
 *
 * Least privilege is only real if it is tested from both sides: support must be
 * able to do the daily work, and must not be able to move money, delete records,
 * or change the shop's rules.
 */

const support = { id: 'sup-1', email: 's@example.com', name: 'Support', phone: null, role: 'SUPPORT' };
const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'usr-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [support, admin, customer].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.Order.findMany = jest.fn(async () => []);
  mockModels.Order.count = jest.fn(async () => 0);
  // The admin order list sums totals through prisma.order.aggregate. The shared
  // mock only carries $transaction, so the delegate is attached here.
  mockModels.prisma.order = {
    aggregate: jest.fn(async () => ({ _sum: { total: '0.00' }, _count: 0 }))
  };
  mockModels.SupportTicket.findMany = jest.fn(async () => []);
  mockModels.SupportTicket.count = jest.fn(async () => 0);
  mockModels.SupportTicket.update = jest.fn(async ({ data }) => ({ id: 't1', ...data }));
  mockModels.ConsultationBooking.findMany = jest.fn(async () => []);
  mockModels.ConsultationBooking.count = jest.fn(async () => 0);
  mockModels.AuditLog.create = jest.fn(async () => ({}));
  mockModels.Product.create = jest.fn(async ({ data }) => ({ id: 'p', ...data }));
});

describe('support role — what it CAN do (PRD H9.4)', () => {
  it('can list orders', async () => {
    const res = await request(app).get('/api/v1/orders').set(as(support));
    expect(res.status).toBe(200);
  });

  it('can list support tickets', async () => {
    const res = await request(app).get('/api/v1/support').set(as(support));
    expect(res.status).toBe(200);
  });

  it('can list consultation bookings', async () => {
    const res = await request(app).get('/api/v1/consultations/admin/bookings').set(as(support));
    expect(res.status).toBe(200);
  });
});

describe('support role — what it CANNOT do (PRD H9.4)', () => {
  const forbidden = [
    ['GET', '/api/v1/orders/admin/refunds', 'the refund queue'],
    ['GET', '/api/v1/orders/admin/export', 'the order export'],
    ['POST', '/api/v1/products', 'create a product'],
    ['POST', '/api/v1/coupons', 'create a coupon'],
    ['POST', '/api/v1/admin/backup', 'take a backup'],
    ['GET', '/api/v1/admin/kpi', 'read the KPIs']
  ];

  forbidden.forEach(([method, url, what]) => {
    it(`cannot ${what}`, async () => {
      const req = method === 'GET' ? request(app).get(url) : request(app).post(url);
      const res = await req.set(as(support)).send({});

      // 403 is the point; a 401 would mean the token was not recognised at all.
      expect(res.status).toBe(403);
    });
  });

  it('cannot delete an order', async () => {
    const res = await request(app).delete('/api/v1/orders/o-1').set(as(support));
    expect(res.status).toBe(403);
  });
});

describe('support role — the boundary is real', () => {
  it('an admin can still do what support cannot', async () => {
    // Same routes, same mocks: only the role differs. If this passes and the
    // forbidden list above passes too, the role is doing something.
    const res = await request(app).get('/api/v1/orders/admin/refunds').set(as(admin));
    expect(res.status).not.toBe(403);
  });

  it('a customer is refused the support routes as well', async () => {
    const res = await request(app).get('/api/v1/orders').set(as(customer));
    expect(res.status).toBe(403);
  });
});
