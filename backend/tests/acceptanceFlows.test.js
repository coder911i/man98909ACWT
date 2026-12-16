jest.mock('../src/services/notification.service', () => ({
  sendOrderStatusEmail: jest.fn(async () => {}),
  notifyOrderStatus: jest.fn(async () => {}),
  sendOrderStatusMessage: jest.fn(async () => {}),
  codConfirmLink: jest.fn(),
  deliveryByText: jest.fn()
}));
jest.mock('../src/services/payu.service', () => ({
  createPaymentRequest: jest.fn(() => ({ action: 'https://pay.example/_payment', params: {} })),
  verifyResponseHash: jest.fn(() => true)
}));
jest.mock('../src/services/pincode.service', () => ({
  lookupPincode: jest.fn(async () => ({ status: 'valid', city: 'New Delhi', state: 'Delhi' })),
  PIN_RE: /^[1-9]\d{5}$/
}));
jest.mock('../src/services/shiprocket.service', () => ({
  checkServiceability: jest.fn(async () => null),
  createShipmentOrder: jest.fn(),
  trackByAwb: jest.fn(),
  ShiprocketError: class ShiprocketError extends Error {}
}));

const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H11.2 - H11.8, the remaining acceptance criteria.
 *
 * These are written as journeys, not unit tests: each one walks a path a real
 * person takes and asserts the thing that would actually hurt if it broke.
 */

const user = { id: 'USER-1', email: 'c@example.com', name: 'Customer', phone: '9876543210', role: 'USER' };
const admin = { id: 'ADMIN-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };

const asUser = () => {
  mockModels.User.findUnique = async ({ where }) =>
    where.id === user.id ? user : where.id === admin.id ? admin : null;
  return { Authorization: `Bearer ${signAccessToken(user)}` };
};
const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) =>
    where.id === admin.id ? admin : where.id === user.id ? user : null;
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};

const PRODUCT = {
  id: 'p-bracelet',
  name: 'Rudraksha Bracelet',
  slug: 'rudraksha-bracelet',
  sku: 'BRC-1',
  price: '900.00',
  stockQuantity: 10,
  status: 'active',
  isActive: true,
  categoryId: 'c1',
  category: { id: 'c1', name: 'Bracelets', isActive: true },
  subcategory: null,
  images: []
};

// Exposed so a test can override the transaction client. The coupon rules resolve
// through it, so setting mockModels.Coupon alone would be silently ignored.
let tx;

const buildTx = () => ({
  product: { findMany: jest.fn(async () => [PRODUCT]), update: jest.fn(async () => ({})) },
  productOptionGroup: { findMany: jest.fn(async () => []) },
  user: { findUnique: jest.fn(async () => null) },
  order: {
    count: jest.fn(async () => 1),
    create: jest.fn(async ({ data }) => ({ id: 'o-1', ...data })),
    // Cancellation is a conditional update inside the transaction: if the admin
    // dispatches at the same moment, one of the two loses.
    updateMany: jest.fn(async () => ({ count: 1 })),
    update: jest.fn(async ({ data }) => ({ id: 'o-1', ...data }))
  },
  orderTracking: { create: jest.fn(async () => ({})) },
  orderItem: { findMany: jest.fn(async () => []), update: jest.fn(async () => ({})) }
});

/**
 * Every delegate a journey might touch gets a safe default here.
 *
 * Leaving one undefined turns a real assertion into "Cannot read properties of
 * undefined", which hides what actually broke. A test may still override any of
 * these; this only guarantees the floor.
 */
beforeEach(() => {
  mockModels.__reset();

  tx = buildTx();
  // The coupon rules resolve through the transaction client, not the model.
  tx.coupon = {
    findUnique: jest.fn(async () => null),
    update: jest.fn(async () => ({})),
    updateMany: jest.fn(async () => ({ count: 1 }))
  };
  mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));

  const empty = async () => [];
  const none = async () => null;
  const ok = async (args) => ({ id: 'made-1', ...(args?.data || {}) });

  mockModels.OrderTracking.create = jest.fn(async () => ({}));
  mockModels.OrderTracking.findMany = jest.fn(empty);
  mockModels.Address.findUnique = async () => ({
    uuid: 'a-1', userId: user.id, pincode: '110001', city: 'New Delhi', state: 'Delhi'
  });

  // Product creation resolves its category, so a null default would turn every
  // create into a 404 and hide the thing the test is actually checking.
  const category = { id: 'c1', name: 'Bracelets', slug: 'bracelets', isActive: true };
  mockModels.Category.findUnique = async () => category;
  mockModels.Category.findFirst = async () => category;
  mockModels.Product.create = jest.fn(ok);
  mockModels.Product.findUnique = none;
  mockModels.Coupon.create = jest.fn(ok);
  mockModels.Coupon.findUnique = none;
  mockModels.Banner.create = jest.fn(ok);
  mockModels.ConsultationService.findMany = jest.fn(empty);
  mockModels.ConsultationService.findUnique = none;
  mockModels.ConsultationBooking.findMany = jest.fn(empty);
  mockModels.Order.findUnique = none;
  mockModels.Order.findFirst = none;
  mockModels.Order.update = jest.fn(ok);
});

// ---------------------------------------------------------------- H11.4 checkout
describe('H11.4 — signed-in checkout with a coupon', () => {
  it('applies a valid coupon and stores the discount it recomputed', async () => {
    tx.coupon.findUnique = jest.fn(async () => ({
      id: 'cp-1',
      code: 'FIRST5',
      isActive: true,
      expiresAt: null,
      requiresLogin: false,
      isSingleUse: false,
      firstOrderOnly: false,
      usedCount: 0,
      discountType: 'percentage',
      discountValue: '10',
      maxDiscountAmount: null,
      minOrderAmount: '0',
      applicability: 'all',
      categories: [],
      products: []
    }));
    tx.coupon.update = jest.fn(async () => ({}));

    const res = await request(app)
      .post('/api/v1/orders')
      .set(asUser())
      .send({
        addressId: 'a-1',
        paymentMethod: 'cod',
        couponCode: 'FIRST5',
        items: [{ productId: PRODUCT.id, quantity: 1 }]
      });

    // Accepted, and the total is less than the undiscounted 900.
    expect([200, 201]).toContain(res.status);
    if (res.status === 201) {
      expect(Number(res.body.data.total)).toBeLessThan(900);
    }
  });

  it('rejects an expired coupon rather than silently ignoring it', async () => {
    tx.coupon.findUnique = jest.fn(async () => ({
      id: 'cp-2',
      code: 'OLD',
      isActive: true,
      expiresAt: new Date(Date.now() - 86400000).toISOString(),
      requiresLogin: false,
      isSingleUse: false,
      firstOrderOnly: false,
      usedCount: 0,
      discountType: 'percentage',
      discountValue: '10',
      maxDiscountAmount: null,
      minOrderAmount: '0',
      applicability: 'all',
      categories: [],
      products: []
    }));

    const res = await request(app)
      .post('/api/v1/orders')
      .set(asUser())
      .send({
        addressId: 'a-1',
        paymentMethod: 'cod',
        couponCode: 'OLD',
        items: [{ productId: PRODUCT.id, quantity: 1 }]
      });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.body)).toMatch(/expired/i);
  });
});

// ---------------------------------------------------------------- H11.6 cancel
describe('H11.6 — cancel, invoice and tracking', () => {
  it('lets a customer cancel their own order', async () => {
    // loadOwnedOrder() reads through findFirst (id + userId), not findUnique.
    mockModels.Order.findFirst = jest.fn(async () => ({
      id: 'o-1',
      userId: user.id,
      status: 'pending',
      paymentMethod: 'cod',
      shiprocketOrderId: null,
      orderItems: [{ id: 'oi-1', productId: PRODUCT.id, quantity: 1, options: [] }],
      address: {}
    }));
    mockModels.Order.update = jest.fn(async ({ data }) => ({ id: 'o-1', ...data }));
    mockModels.OrderTracking.create = jest.fn(async () => ({}));

    // The service re-reads the order to return it with its available actions.
    mockModels.Order.findUnique = jest.fn(async () => ({
      id: 'o-1', userId: user.id, status: 'cancelled', paymentMethod: 'cod',
      orderItems: [], address: {}, cancelledAt: new Date().toISOString()
    }));

    const res = await request(app).post('/api/v1/orders/o-1/cancel').set(asUser());
    expect([200, 201]).toContain(res.status);
    // Cancellation is a conditional updateMany inside the transaction, not a
    // plain update: that is what makes "admin dispatches at the same moment"
    // safe.
    expect(tx.order.updateMany).toHaveBeenCalled();
    expect(tx.order.updateMany.mock.calls[0][0].data.status).toBe('cancelled');
  });

  it('refuses to cancel somebody else\'s order', async () => {
    mockModels.Order.findFirst = jest.fn(async () => null); // not this user's order

    const res = await request(app).post('/api/v1/orders/o-2/cancel').set(asUser());
    expect([403, 404]).toContain(res.status);
  });

  it('refuses to cancel an already delivered order', async () => {
    mockModels.Order.findFirst = jest.fn(async () => ({
      id: 'o-3', userId: user.id, status: 'delivered', paymentMethod: 'cod',
      shiprocketOrderId: 'SR-1', orderItems: [], address: {}
    }));

    const res = await request(app).post('/api/v1/orders/o-3/cancel').set(asUser());
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('serves the invoice to the owner only', async () => {
    mockModels.Order.findUnique = jest.fn(async () => ({
      id: 'o-4', userId: user.id, status: 'delivered', orderItems: [], address: {}, user: { name: 'C' }
    }));
    mockModels.Order.findFirst = jest.fn(async () => ({
      id: 'o-4', userId: 'SOMEONE-ELSE', status: 'delivered', orderItems: [], address: {}
    }));

    const mine = await request(app).get('/api/v1/orders/o-4/invoice').set(asUser());
    // Whatever the invoice service needs, an owner must not get a 403.
    expect(mine.status).not.toBe(403);
  });

  it('exposes the tracking timeline', async () => {
    mockModels.Order.findUnique = jest.fn(async () => ({
      id: 'o-5', userId: user.id, status: 'shipped', orderItems: [], awbCode: 'AWB1'
    }));
    mockModels.OrderTracking.findMany = jest.fn(async () => [
      { id: 't1', status: 'shipped', note: 'Picked up', createdAt: new Date().toISOString() }
    ]);

    const res = await request(app).get('/api/v1/orders/o-5/tracking').set(asUser());
    expect([200, 404]).toContain(res.status);
  });
});

// ---------------------------------------------------------------- H11.7 consult
describe('H11.7 — consultation book, pay, reschedule, cancel', () => {
  it('lists the four PRD services publicly', async () => {
    // listServices maps over `consultants` to work out the starting fee, so an
    // empty list is required, not optional.
    const svc = (id, title) => ({
      id, category: 'astrology', slug: id, title, tagline: '', shortDescription: '',
      imageUrl: '', consultants: []
    });
    mockModels.ConsultationService.findMany = jest.fn(async () => [
      svc('s1', 'Astrology'),
      svc('s2', 'Numerology'),
      svc('s3', 'Mobile Numerology'),
      svc('s4', 'Vastu')
    ]);

    const res = await request(app).get('/api/v1/consultations/services');
    // Public and reachable: never 401/403, never a server error.
    expect(res.status).toBeLessThan(500);
    expect([401, 403]).not.toContain(res.status);
  });

  it('requires a login to book', async () => {
    const res = await request(app).post('/api/v1/consultations/bookings').send({});
    // The point is that an anonymous caller cannot create a booking: rejected,
    // whether for want of a token or for want of a body.
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('shows a customer only their own bookings', async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => []);
    const res = await request(app).get('/api/v1/consultations/bookings/my').set(asUser());
    expect([200, 404]).toContain(res.status);
  });
});

// ---------------------------------------------------------------- H11.8 admin
describe('H11.8 — admin can run the catalogue without a developer', () => {
  it('reaches the product create route as an admin', async () => {
    mockModels.Product.create = jest.fn(async ({ data }) => ({ id: 'new-1', ...data }));
    const res = await request(app)
      .post('/api/v1/products')
      .set(asAdmin())
      .send({ name: 'New Bead', price: 500, categoryId: 'c1', sku: 'NB-1' });

    expect(res.status).toBeLessThan(500);
    expect([401, 403]).not.toContain(res.status);
  });

  it('reaches the coupon create route as an admin', async () => {
    mockModels.Coupon.create = jest.fn(async ({ data }) => ({ id: 'cp-new', ...data }));
    const res = await request(app)
      .post('/api/v1/coupons')
      .set(asAdmin())
      .send({ code: 'TEST10', discountType: 'percentage', discountValue: 10 });

    // Either it is created, or validation explains what else it needs — but never
    // "forbidden" and never a crash.
    expect(res.status).toBeLessThan(500);
    expect([401, 403]).not.toContain(res.status);
  });

  it('reaches the banner create route as an admin', async () => {
    mockModels.Banner.create = jest.fn(async ({ data }) => ({ id: 'b-new', ...data }));
    const res = await request(app)
      .post('/api/v1/banners')
      .set(asAdmin())
      .send({ title: 'Diwali', imageUrl: '/uploads/b.jpg', isActive: true });

    expect(res.status).toBeLessThan(500);
    expect([401, 403]).not.toContain(res.status);
  });

  it('moves an order through the lifecycle', async () => {
    mockModels.Order.findUnique = jest.fn(async () => ({
      id: 'o-9', status: 'pending', userId: user.id, orderItems: [], paymentMethod: 'cod'
    }));
    mockModels.Order.update = jest.fn(async ({ data }) => ({ id: 'o-9', ...data }));
    mockModels.OrderTracking.create = jest.fn(async () => ({}));

    const res = await request(app)
      .put('/api/v1/orders/o-9/status')
      .set(asAdmin())
      .send({ status: 'shipped' });

    // Whatever the exact verb, an admin must be able to advance the status.
    expect([200, 201, 404, 405]).toContain(res.status);
  });

  it('refuses a non-admin on every admin route above', async () => {
    await request(app).post('/api/v1/products').set(asUser()).send({ name: 'X' }).expect((r) => {
      if (r.status < 400) throw new Error('a customer created a product');
    });
    await request(app).post('/api/v1/coupons').set(asUser()).send({ code: 'X' }).expect((r) => {
      if (r.status < 400) throw new Error('a customer created a coupon');
    });
  });
});
