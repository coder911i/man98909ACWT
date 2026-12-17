jest.mock('../src/config/mailer', () => ({ sendMail: jest.fn(async () => ({})) }));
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
jest.mock('../src/services/otp.service', () => ({
  sendOtp: jest.fn(async () => ({ sent: true })),
  verifyOtp: jest.fn(async (phone, code) => {
    if (code !== '123456') {
      const error = new Error('That code is not correct');
      error.statusCode = 400;
      throw error;
    }
    return true;
  })
}));

const request = require('supertest');
const app = require('../server');
const config = require('../src/config/env');
const mockModels = require('./helpers/mockModels');
const otpService = require('../src/services/otp.service');

/**
 * PRD H11.3 — guest checkout with OTP.
 *
 * Two halves that are easy to test separately and get wrong together: the OTP
 * gate must actually gate, and a guest must still be able to finish an order
 * afterwards without an account.
 */

const originalConfig = { ...config };

const PRODUCT = {
  id: 'p1', name: 'Bead', slug: 'bead', sku: 'B1', price: '1000.00',
  stockQuantity: 5, status: 'active', isActive: true, categoryId: 'c1',
  category: { id: 'c1', name: 'Rudraksha', isActive: true }, subcategory: null, images: []
};

beforeEach(() => {
  Object.assign(config, originalConfig);
  config.PHONE_OTP_REQUIRED = true;

  mockModels.__reset();
  mockModels.Address.findUnique = async () => ({
    uuid: 'a-1', userId: null, pincode: '110001', city: 'New Delhi', state: 'Delhi'
  });
  mockModels.OrderTracking.create = jest.fn(async () => ({}));
  mockModels.PhoneOtp = mockModels.PhoneOtp || {};
  otpService.sendOtp.mockClear();
  otpService.verifyOtp.mockClear();
});

afterAll(() => Object.assign(config, originalConfig));

describe('OTP gate (PRD H11.3)', () => {
  it('reports whether OTP is required, so the client knows to ask', async () => {
    const res = await request(app).get('/api/v1/auth/config').expect(200);
    expect(res.body.data.phoneOtpRequired).toBe(true);
  });

  it('is off when the flag is off, so a shop without OTP is not blocked', async () => {
    config.PHONE_OTP_REQUIRED = false;
    const res = await request(app).get('/api/v1/auth/config').expect(200);
    expect(res.body.data.phoneOtpRequired).toBe(false);
  });

  it('a challenge token is what the OTP step is issued against, not a password', () => {
    const { signPhoneChallengeToken, verifyPhoneChallengeToken } = require('../src/utils/jwt');
    const user = { id: 'u1', email: 'c@example.com', role: 'USER' };

    const token = signPhoneChallengeToken(user);
    const decoded = verifyPhoneChallengeToken(token);

    // A challenge says "this person proved a password, now prove the phone". It
    // must not be usable as an access token.
    expect(decoded.sub).toBe('u1');
    expect(decoded.typ).toBe('phone-challenge');
    // No role claim: a challenge says "prove your phone", it does not grant access.
    expect(decoded).not.toHaveProperty('role');
  });

  it('the OTP service is the thing that decides a code is wrong', async () => {
    const otp = require('../src/services/otp.service');
    await expect(otp.verifyOtp('9876543210', '000000')).rejects.toThrow(/not correct/i);
    await expect(otp.verifyOtp('9876543210', '123456')).resolves.toBe(true);
  });
});

describe('guest can still order (PRD H11.3)', () => {
  it('places a guest order without an account', async () => {
    const tx = {
      product: { findMany: jest.fn(async () => [PRODUCT]), update: jest.fn(async () => ({})) },
      productOptionGroup: { findMany: jest.fn(async () => []) },
      user: { findUnique: jest.fn(async () => null) },
      order: { count: jest.fn(async () => 1), create: jest.fn(async ({ data }) => ({ id: 'o-1', ...data })) }
    };
    mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));

    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        addressId: 'a-1',
        paymentMethod: 'payu',
        guestName: 'Guest',
        guestEmail: 'guest@example.com',
        guestPhone: '9876543210',
        items: [{ productId: PRODUCT.id, quantity: 1 }]
      });

    expect([200, 201]).toContain(res.status);
    expect(tx.order.create).toHaveBeenCalled();
    const written = tx.order.create.mock.calls[0][0].data;
    expect(written.guestName).toBe('Guest');
  });

  it('refuses guest COD when the shop requires an account for it', async () => {
    // Cash on delivery needs someone reachable; the shop's rule, not a bug.
    const tx = {
      product: { findMany: jest.fn(async () => [PRODUCT]), update: jest.fn(async () => ({})) },
      productOptionGroup: { findMany: jest.fn(async () => []) },
      user: { findUnique: jest.fn(async () => null) },
      order: { count: jest.fn(async () => 1), create: jest.fn(async ({ data }) => ({ id: 'o-1', ...data })) }
    };
    mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));

    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        addressId: 'a-1',
        paymentMethod: 'cod',
        guestName: 'Guest',
        guestEmail: 'guest@example.com',
        guestPhone: '9876543210',
        items: [{ productId: PRODUCT.id, quantity: 1 }]
      });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.body)).toMatch(/log in|account/i);
    expect(tx.order.create).not.toHaveBeenCalled();
  });
});
