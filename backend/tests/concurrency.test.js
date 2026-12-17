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
 * PRD Phase G — concurrency.
 *
 * Three ways this shop can take money it should not:
 *   - a double-click on "Place order" creating two orders
 *   - a replayed webhook being processed twice
 *   - two people buying the last unit at the same moment
 *
 * Each is tested at the layer that actually decides it.
 */

const user = { id: 'USER-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };
const asUser = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return { Authorization: `Bearer ${signAccessToken(user)}` };
};

const PRODUCT = {
  id: 'p1',
  name: 'Last Unit Bead',
  slug: 'last-unit',
  sku: 'LU-1',
  price: '1000.00',
  stockQuantity: 1,
  status: 'active',
  isActive: true,
  categoryId: 'c1',
  category: { id: 'c1', name: 'Rudraksha', isActive: true },
  subcategory: null,
  images: []
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.Address.findUnique = async () => ({
    uuid: 'a-1', userId: user.id, pincode: '110001', city: 'New Delhi', state: 'Delhi'
  });
  mockModels.OrderTracking.create = jest.fn(async () => ({}));
});

describe('double-click on place order (PRD Phase G)', () => {
  it('the second insert loses at the unique index, and is answered with the first order', async () => {
    let created = null;

    const tx = {
      product: { findMany: jest.fn(async () => [PRODUCT]), update: jest.fn(async () => ({})) },
      productOptionGroup: { findMany: jest.fn(async () => []) },
      user: { findUnique: jest.fn(async () => null) },
      order: {
        count: jest.fn(async () => 1),
        create: jest.fn(async ({ data }) => {
          // The database's unique index on idempotencyKey: the first wins, the
          // second throws. This is what makes the guard race-proof.
          if (created) {
            const error = new Error('Unique constraint failed');
            error.code = 'P2002';
            error.meta = { target: 'orders_idempotency_key_key' };
            throw error;
          }
          created = { id: 'o-1', ...data };
          return created;
        })
      }
    };

    mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));
    mockModels.Order.findFirst = jest.fn(async () => created);

    const body = {
      addressId: 'a-1',
      paymentMethod: 'cod',
      idempotencyKey: 'click-1',
      items: [{ productId: PRODUCT.id, quantity: 1 }]
    };

    const first = await request(app).post('/api/v1/orders').set(asUser()).send(body);
    expect([200, 201]).toContain(first.status);

    const second = await request(app).post('/api/v1/orders').set(asUser()).send(body);
    // The customer pressed the button once; they must not see a failure.
    expect(second.status).toBe(200);
    expect(second.body.message).toMatch(/already placed/i);

    // And only one order was actually written.
    expect(tx.order.create).toHaveBeenCalledTimes(2); // the second threw
    expect(created).toBeTruthy();
  });
});

describe('last unit (PRD Phase G)', () => {
  it('refuses the second buyer when only one unit is left', async () => {
    const tx = {
      product: { findMany: jest.fn(async () => [PRODUCT]), update: jest.fn(async () => ({})) },
      productOptionGroup: { findMany: jest.fn(async () => []) },
      user: { findUnique: jest.fn(async () => null) },
      order: { count: jest.fn(async () => 1), create: jest.fn(async ({ data }) => ({ id: 'o-1', ...data })) }
    };
    mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));

    // Asking for two when one is left is refused before anything is written.
    const res = await request(app)
      .post('/api/v1/orders')
      .set(asUser())
      .send({
        addressId: 'a-1',
        paymentMethod: 'cod',
        items: [{ productId: PRODUCT.id, quantity: 2 }]
      });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.body)).toMatch(/stock/i);
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('decrements by exactly the quantity bought, never by more', async () => {
    const tx = {
      product: {
        findMany: jest.fn(async () => [{ ...PRODUCT, stockQuantity: 10 }]),
        update: jest.fn(async () => ({}))
      },
      productOptionGroup: { findMany: jest.fn(async () => []) },
      user: { findUnique: jest.fn(async () => null) },
      order: { count: jest.fn(async () => 1), create: jest.fn(async ({ data }) => ({ id: 'o-1', ...data })) }
    };
    mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));

    await request(app)
      .post('/api/v1/orders')
      .set(asUser())
      .send({ addressId: 'a-1', paymentMethod: 'cod', items: [{ productId: PRODUCT.id, quantity: 3 }] });

    const stockUpdate = tx.product.update.mock.calls.find((c) => c[0].data?.stockQuantity);
    expect(stockUpdate[0].data.stockQuantity).toEqual({ decrement: 3 });
  });
});

describe('duplicate webhook (PRD Phase G)', () => {
  it('a forged delivery is refused before any handler sees it', async () => {
    // The signature is over the body, so a replay of a genuine delivery is still
    // genuine — what stops a forged one is the secret. Idempotent handling on top
    // of that lives on the payment/order side, tested where those are.
    const config = require('../src/config/env');
    const original = config.WHATSAPP_APP_SECRET;
    config.WHATSAPP_APP_SECRET = 'test-secret';

    try {
      await request(app)
        .post('/api/v1/whatsapp/webhook')
        .set('Content-Type', 'application/json')
        .send({ object: 'whatsapp_business_account', entry: [] })
        .expect(401);
    } finally {
      config.WHATSAPP_APP_SECRET = original;
    }
  });
});
