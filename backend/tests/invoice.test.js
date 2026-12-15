const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const owner = { id: 'user-1', email: 'owner@example.com', name: 'Owner', phone: null, role: 'USER' };
const stranger = { id: 'user-2', email: 'stranger@example.com', name: 'Stranger', phone: null, role: 'USER' };
const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };

const tokenFor = (user) => {
  // protect() looks the user up by id, so the same fake must answer both users.
  mockModels.User.findUnique = async ({ where }) => [owner, stranger, admin].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};

const orderOf = (userId) => ({
  id: 'order-1',
  orderNumber: 'ORD-1001',
  userId,
  status: 'paid',
  paymentMethod: 'payu',
  payuTxnId: 'TXN-9',
  subtotal: 1200,
  discountAmount: 100,
  shippingFee: 60,
  codFee: 0,
  advanceAmount: 0,
  prepaidDiscount: 0,
  total: 1160,
  currency: 'INR',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  address: { line1: '12 MG Road', city: 'Pune', state: 'MH', pincode: '411001', country: 'India', phone: '9999999999' },
  orderItems: [
    { productName: '5 Mukhi Rudraksha', quantity: 1, unitPrice: 1200, lineTotal: 1200 }
  ],
  user: { id: userId, name: 'Owner', email: 'owner@example.com' }
});

describe('order invoice PDF', () => {
  beforeEach(() => {
    mockModels.__reset();
  });

  it('refuses anonymous callers', async () => {
    await request(app).get('/api/v1/orders/order-1/invoice').expect(401);
  });

  it('refuses a customer who does not own the order', async () => {
    mockModels.Order.findUnique = async () => orderOf(owner.id);

    await request(app)
      .get('/api/v1/orders/order-1/invoice')
      .set('Authorization', `Bearer ${tokenFor(stranger)}`)
      .expect(403);
  });

  it('returns a real PDF to the owner', async () => {
    mockModels.Order.findUnique = async () => orderOf(owner.id);

    const res = await request(app)
      .get('/api/v1/orders/order-1/invoice')
      .set('Authorization', `Bearer ${tokenFor(owner)}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('invoice-ORD-1001.pdf');
    // A real PDF starts with the %PDF- magic bytes and ends with EOF.
    expect(res.body.slice(0, 5).toString()).toBe('%PDF-');
    expect(res.body.length).toBeGreaterThan(1000);
  });

  it('lets an admin download any invoice', async () => {
    mockModels.Order.findUnique = async () => orderOf(owner.id);

    await request(app)
      .get('/api/v1/orders/order-1/invoice')
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .expect(200);
  });

  it('404s for an unknown order and returns metadata for a known one', async () => {
    mockModels.Order.findUnique = async () => null;
    await request(app)
      .get('/api/v1/orders/missing/invoice')
      .set('Authorization', `Bearer ${tokenFor(owner)}`)
      .expect(404);

    mockModels.Order.findUnique = async () => orderOf(owner.id);
    const meta = await request(app)
      .get('/api/v1/orders/order-1/invoice/meta')
      .set('Authorization', `Bearer ${tokenFor(owner)}`)
      .expect(200);

    expect(meta.body.data.orderNumber).toBe('ORD-1001');
  });
});
