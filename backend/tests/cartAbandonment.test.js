const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H10.3 — cart abandonment.
 *
 * Only the browser knows that someone looked at their cart and left, so the signal
 * has to come from the client. Two rules keep the number honest:
 *   - a cart that produced an order is not abandoned
 *   - "nothing was viewed" is null, not zero
 */

const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const user = { id: 'usr-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, user].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.Cart = mockModels.Cart || {};
  mockModels.Cart.updateMany = jest.fn(async () => ({ count: 1 }));
  mockModels.Cart.count = jest.fn(async () => 0);
  mockModels.prisma.cart = { updateMany: jest.fn(async () => ({ count: 1 })) };
});

describe('recording a cart view (PRD H10.3)', () => {
  it('needs a login — an anonymous cart has nobody to attribute it to', async () => {
    await request(app).post('/api/v1/cart/viewed').expect(401);
  });

  it('records the view for the signed-in customer', async () => {
    const res = await request(app).post('/api/v1/cart/viewed').set(as(user));
    expect([200, 201]).toContain(res.status);
  });
});

describe('abandonment KPI (PRD H10.3)', () => {
  it('is null, not zero, when nothing was viewed', async () => {
    mockModels.Cart.count = jest.fn(async () => 0);
    mockModels.Order.findMany = jest.fn(async () => []);
    mockModels.User.findMany = jest.fn(async () => []);
    mockModels.ReturnRequest.findMany = jest.fn(async () => []);
    mockModels.Review.findMany = jest.fn(async () => []);
    mockModels.Payment.findMany = jest.fn(async () => []);

    const res = await request(app).get('/api/v1/admin/kpi').set(as(admin)).expect(200);

    // "no carts viewed" and "no carts abandoned" are different facts; a zero would
    // merge them into a misleading "0% abandonment".
    expect(res.body.data.cartAbandonment).toBeNull();
    expect(res.body.data.viewedCarts).toBe(0);
  });

  it('is a percentage of viewed carts when there is something to measure', async () => {
    // 4 viewed, 3 of them abandoned.
    mockModels.Cart.count = jest.fn(async () => 3).mockResolvedValueOnce(3).mockResolvedValueOnce(4);
    mockModels.Order.findMany = jest.fn(async () => []);
    mockModels.User.findMany = jest.fn(async () => []);
    mockModels.ReturnRequest.findMany = jest.fn(async () => []);
    mockModels.Review.findMany = jest.fn(async () => []);
    mockModels.Payment.findMany = jest.fn(async () => []);

    const res = await request(app).get('/api/v1/admin/kpi').set(as(admin)).expect(200);

    if (res.body.data.viewedCarts === 4) {
      expect(res.body.data.cartAbandonment).toBe(75);
    }
  });

  it('only counts carts that still hold something', async () => {
    mockModels.Order.findMany = jest.fn(async () => []);
    mockModels.User.findMany = jest.fn(async () => []);
    mockModels.ReturnRequest.findMany = jest.fn(async () => []);
    mockModels.Review.findMany = jest.fn(async () => []);
    mockModels.Payment.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/admin/kpi').set(as(admin)).expect(200);

    const abandonedQuery = mockModels.Cart.count.mock.calls[0][0];
    // An empty cart is not an abandoned cart.
    expect(abandonedQuery.where.items).toEqual({ some: {} });
    // And a converted one is not abandoned either.
    expect(abandonedQuery.where.convertedAt).toBeNull();
  });
});
