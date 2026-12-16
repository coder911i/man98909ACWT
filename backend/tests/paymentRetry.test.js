const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

// The PayU form builder refuses to run without merchant credentials, which the
// test environment does not have. The retry logic is what is under test here.
jest.mock('../src/services/payu.service', () => ({
  createPaymentRequest: jest.fn(() => ({ action: 'https://payu.test', fields: {} })),
  verifyResponseHash: jest.fn(() => true)
}));

const customer = { id: 'user-1', email: 'c@example.com', name: 'Asha', phone: '9876543210', role: 'USER' };
const tokenFor = (user = customer) => {
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const asCustomer = () => ({ Authorization: `Bearer ${tokenFor()}` });

const pendingOrder = (overrides = {}) => ({
  id: 'o1',
  userId: 'user-1',
  orderNumber: 'ORD-1001',
  status: 'pending',
  total: 1160,
  advanceAmount: 0,
  guestName: null,
  guestEmail: null,
  guestPhone: null,
  ...overrides
});

describe("resuming an abandoned payment", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findUnique = async () => pendingOrder();
    mockModels.Order.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
  });

  it("requires login", async () => {
    await request(app).post('/api/v1/orders/o1/retry-payment').expect(401);
  });

  it("refuses another customer's order, and does not confirm it exists", async () => {
    mockModels.Order.findUnique = async () => pendingOrder({ userId: 'someone-else' });

    const res = await request(app)
      .post('/api/v1/orders/o1/retry-payment')
      .set(asCustomer())
      .expect(404);

    expect(res.body.message).toMatch(/not found/i);
    expect(mockModels.Order.update).not.toHaveBeenCalled();
  });

  it("refuses an order that is already paid", async () => {
    mockModels.Order.findUnique = async () => pendingOrder({ status: 'paid' });

    const res = await request(app)
      .post('/api/v1/orders/o1/retry-payment')
      .set(asCustomer())
      .expect(409);

    expect(res.body.message).toMatch(/nothing left to pay/i);
    expect(mockModels.Order.update).not.toHaveBeenCalled();
  });

  it("issues a fresh txnid so the abandoned attempt cannot be replayed", async () => {
    mockModels.Order.findUnique = async () => pendingOrder({ payuTxnId: 'old-attempt' });

    await request(app).post('/api/v1/orders/o1/retry-payment').set(asCustomer());

    const { data } = mockModels.Order.update.mock.calls[0][0];
    expect(data.payuTxnId).toBeDefined();
    expect(data.payuTxnId).not.toBe('old-attempt');
  });

  it("charges the advance when the order has one", async () => {
    mockModels.Order.findUnique = async () => pendingOrder({ advanceAmount: 200, total: 1160 });

    const res = await request(app)
      .post('/api/v1/orders/o1/retry-payment')
      .set(asCustomer())
      .expect(200);

    expect(res.body.data.amountDue).toBe(200);
  });

  it("charges the full total when there is no advance", async () => {
    const res = await request(app)
      .post('/api/v1/orders/o1/retry-payment')
      .set(asCustomer())
      .expect(200);

    expect(res.body.data.amountDue).toBe(1160);
  });
});
