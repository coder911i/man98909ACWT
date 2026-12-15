const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };

const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, customer].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};

const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

const order = (overrides = {}) => ({
  orderNumber: 'ORD-1001',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  user: { name: 'Asha', email: 'asha@example.com' },
  guestName: null,
  guestEmail: null,
  subtotal: 1200,
  discountAmount: 100,
  shippingFee: 60,
  total: 1160,
  status: 'paid',
  paymentMethod: 'payu',
  _count: { orderItems: 2 },
  ...overrides,
});

describe('sales report CSV', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findMany = async () => [order()];
  });

  it('is admin only', async () => {
    await request(app).get('/api/v1/orders/admin/export').expect(401);
    await request(app)
      .get('/api/v1/orders/admin/export')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it('returns a CSV attachment with the expected header', async () => {
    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('attachment; filename="orders-');

    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe(
      'Order number,Date,Customer,Email,Items,Subtotal,Discount,Shipping,Total,Status,Payment method'
    );
    expect(lines[1]).toBe(
      'ORD-1001,2026-12-01T10:00:00.000Z,Asha,asha@example.com,2,1200,100,60,1160,paid,payu'
    );
  });

  it('quotes cells that contain a comma or a quote', async () => {
    mockModels.Order.findMany = async () => [
      order({ guestName: 'Rao, "Ravi"', user: null, guestEmail: 'ravi@example.com' })
    ];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    const row = res.text.trim().split('\n')[1];

    // The name must stay one cell even though it holds a comma and quotes.
    expect(row).toContain('"Rao, ""Ravi"""');
    expect(row.split(',').length).toBeGreaterThan(11);
  });

  it('falls back to the guest name when the order has no user', async () => {
    mockModels.Order.findMany = async () => [
      order({ user: null, guestName: 'Guest Buyer', guestEmail: 'guest@example.com' })
    ];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    expect(res.text).toContain('Guest Buyer,guest@example.com');
  });

  it('includes the whole end day and rejects impossible ranges', async () => {
    mockModels.Order.findMany = jest.fn(async () => []);

    await request(app)
      .get('/api/v1/orders/admin/export?from=2026-12-01&to=2026-12-01')
      .set(asAdmin())
      .expect(200);

    const { where } = mockModels.Order.findMany.mock.calls[0][0];
    expect(where.createdAt.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(where.createdAt.lte.getHours()).toBe(23);
    expect(where.createdAt.lte.getMinutes()).toBe(59);

    await request(app)
      .get('/api/v1/orders/admin/export?from=not-a-date')
      .set(asAdmin())
      .expect(400);

    await request(app)
      .get('/api/v1/orders/admin/export?from=2026-12-10&to=2026-12-01')
      .set(asAdmin())
      .expect(400);
  });

  it('never caches a report that contains customer data', async () => {
    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});
