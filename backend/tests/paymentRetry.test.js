jest.mock('../src/services/payu.service', () => ({
  createPaymentRequest: jest.fn((p) => ({ action: 'https://pay.example/_payment', params: p })),
  verifyResponseHash: jest.fn(() => true)
}));

const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const payu = require('../src/services/payu.service');

/**
 * PRD H11.5 — a failed payment can be retried.
 *
 * The retry path is where money is most likely to be taken twice or from the
 * wrong person, so the guards matter more than the happy path.
 */

const user = { id: 'USER-1', email: 'c@example.com', name: 'Customer', phone: '9876543210', role: 'USER' };
const other = { id: 'USER-2', email: 'o@example.com', name: 'Other', phone: '9876543211', role: 'USER' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [user, other].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

const order = (over = {}) => ({
  id: 'o-1',
  userId: user.id,
  status: 'pending',
  orderNumber: 'AST-1',
  total: '1500.00',
  advanceAmount: null,
  guestName: null,
  guestEmail: null,
  guestPhone: null,
  ...over
});

beforeEach(() => {
  mockModels.__reset();
  mockModels.Order.findUnique = jest.fn(async () => order());
  mockModels.Order.update = jest.fn(async ({ data }) => ({ id: 'o-1', ...data }));
  payu.createPaymentRequest.mockClear();
});

describe('payment retry (PRD H11.5)', () => {
  it('returns a fresh payment request for a pending order', async () => {
    const res = await request(app)
      .post('/api/v1/orders/o-1/retry-payment')
      .set(as(user))
      .expect(200);

    expect(res.body.data.orderNumber).toBe('AST-1');
    expect(res.body.data.amountDue).toBe(1500);
    expect(res.body.data.payuPayment.action).toMatch(/pay\.example/);
    expect(payu.createPaymentRequest).toHaveBeenCalledTimes(1);
  });

  it('mints a NEW txnid, so the gateway does not see a duplicate of the failed one', async () => {
    await request(app).post('/api/v1/orders/o-1/retry-payment').set(as(user)).expect(200);

    const written = mockModels.Order.update.mock.calls[0][0].data;
    expect(written.payuTxnId).toMatch(/^[0-9a-f]{20}$/);
  });

  it('refuses somebody else\'s order — with 404, not 403, so ids cannot be probed', async () => {
    await request(app)
      .post('/api/v1/orders/o-1/retry-payment')
      .set(as(other))
      .expect(404);

    expect(payu.createPaymentRequest).not.toHaveBeenCalled();
  });

  it('refuses an order that is no longer pending', async () => {
    for (const status of ['paid', 'shipped', 'delivered', 'cancelled']) {
      mockModels.Order.findUnique = jest.fn(async () => order({ status }));
      const res = await request(app).post('/api/v1/orders/o-1/retry-payment').set(as(user));
      expect(res.status).toBe(409);
    }
    expect(payu.createPaymentRequest).not.toHaveBeenCalled();
  });

  it('refuses an order with nothing left to pay', async () => {
    mockModels.Order.findUnique = jest.fn(async () => order({ total: '0.00' }));

    const res = await request(app).post('/api/v1/orders/o-1/retry-payment').set(as(user));
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/no amount due/i);
  });

  it('charges only the advance on a COD order that already paid part of it', async () => {
    mockModels.Order.findUnique = jest.fn(async () => order({ advanceAmount: '99.00' }));

    const res = await request(app)
      .post('/api/v1/orders/o-1/retry-payment')
      .set(as(user))
      .expect(200);

    // Not the full total: the balance is collected on delivery.
    expect(res.body.data.amountDue).toBe(99);
  });

  it('needs a login', async () => {
    await request(app).post('/api/v1/orders/o-1/retry-payment').expect(401);
  });

  it('answers 404 for an order that does not exist', async () => {
    mockModels.Order.findUnique = jest.fn(async () => null);
    await request(app).post('/api/v1/orders/nope/retry-payment').set(as(user)).expect(404);
  });
});
