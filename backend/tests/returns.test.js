const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const { checkEligibility, RETURN_WINDOW_DAYS } = require('../src/services/return.service');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };

const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, customer].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};
const asCustomer = () => ({ Authorization: `Bearer ${tokenFor(customer)}` });
const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

const order = (overrides = {}) => ({
  id: 'o1',
  userId: 'user-1',
  status: 'delivered',
  deliveredAt: daysAgo(2),
  refundRequired: false,
  ...overrides
});

describe("return eligibility — the published 7-day window", () => {
  it("accepts a delivery inside the window", () => {
    const result = checkEligibility(order({ deliveredAt: daysAgo(2) }));
    expect(result.eligible).toBe(true);
    expect(result.daysRemaining).toBeGreaterThan(0);
  });

  it("accepts the last day of the window", () => {
    expect(checkEligibility(order({ deliveredAt: daysAgo(RETURN_WINDOW_DAYS - 1) })).eligible).toBe(true);
  });

  it("rejects a delivery past the window and says how late it is", () => {
    const result = checkEligibility(order({ deliveredAt: daysAgo(10) }));
    expect(result.eligible).toBe(false);
    expect(result.reason).toMatch(/7-day return window closed/);
  });

  it("rejects an order that was never delivered", () => {
    expect(checkEligibility(order({ status: 'shipped' })).reason).toMatch(/only a delivered order/i);
  });

  it("sends a cancelled order to the cancellation flow, not returns", () => {
    expect(checkEligibility(order({ status: 'cancelled' })).reason).toMatch(/cancelled order/i);
  });

  it("refuses to guess when no delivery date was recorded", () => {
    const result = checkEligibility(order({ deliveredAt: null }));
    expect(result.eligible).toBe(false);
    expect(result.reason).toMatch(/delivery date .* not recorded/i);
  });
});

describe("return requests — customer side", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findUnique = async () => order();
    mockModels.ReturnRequest.findFirst = async () => null;
    mockModels.ReturnRequest.create = async ({ data }) => ({ id: 'r1', ...data });
  });

  it("requires login", async () => {
    await request(app).post('/api/v1/returns').send({ orderId: 'o1', reason: 'wrong size delivered' }).expect(401);
  });

  it("creates a request for a delivered order inside the window", async () => {
    const res = await request(app)
      .post('/api/v1/returns')
      .set(asCustomer())
      .send({ orderId: 'o1', reason: 'The bead arrived cracked in two' })
      .expect(201);

    expect(res.body.data.request.status).toBe('requested');
  });

  it("rejects a reason that is too short to act on", async () => {
    await request(app).post('/api/v1/returns').set(asCustomer()).send({ orderId: 'o1', reason: 'bad' }).expect(400);
  });

  it("rejects a request outside the window", async () => {
    mockModels.Order.findUnique = async () => order({ deliveredAt: daysAgo(20) });
    await request(app)
      .post('/api/v1/returns')
      .set(asCustomer())
      .send({ orderId: 'o1', reason: 'I changed my mind about this' })
      .expect(400);
  });

  it("refuses a second open request for the same order", async () => {
    mockModels.ReturnRequest.findFirst = async () => ({ id: 'existing' });
    await request(app)
      .post('/api/v1/returns')
      .set(asCustomer())
      .send({ orderId: 'o1', reason: 'I changed my mind about this' })
      .expect(409);
  });

  it("does not reveal another customer's order", async () => {
    mockModels.Order.findUnique = async () => order({ userId: 'someone-else' });
    await request(app)
      .post('/api/v1/returns')
      .set(asCustomer())
      .send({ orderId: 'o1', reason: 'I changed my mind about this' })
      .expect(404);
  });
});

describe("return decisions — admin side", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findUnique = async () => order();
    mockModels.Order.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.OrderItem.findMany = async () => [{ productId: 'p1', quantity: 2 }];
    mockModels.Product.findMany = async () => [{ id: 'p1', name: '5 Mukhi', stockQuantity: 3 }];
    mockModels.Product.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
    mockModels.ReturnRequest.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.ReturnRequest.updateMany = jest.fn(async () => ({ count: 1 }));
    mockModels.ReturnRequest.findUnique = async () => ({ id: 'r1', orderId: 'o1', status: 'requested' });
  });

  it("is admin only", async () => {
    await request(app).get('/api/v1/returns').set(asCustomer()).expect(403);
  });

  it("refuses an impossible transition instead of silently ignoring it", async () => {
    mockModels.ReturnRequest.findUnique = async () => ({ id: 'r1', orderId: 'o1', status: 'rejected' });

    const res = await request(app)
      .patch('/api/v1/returns/r1')
      .set(asAdmin())
      .send({ status: 'approved' })
      .expect(409);

    expect(res.body.message).toMatch(/Cannot move a return/);
    expect(mockModels.Product.update).not.toHaveBeenCalled();
  });

  it("approves, restores stock through the audited transaction and flags the refund", async () => {
    mockModels.ReturnRequest.findUnique = async () => ({ id: 'r1', orderId: 'o1', status: 'requested' });

    const res = await request(app)
      .patch('/api/v1/returns/r1')
      .set(asAdmin())
      .send({ status: 'approved', note: 'Verified the damage photo' })
      .expect(200);

    // Stock 3 + returned 2 = 5
    expect(mockModels.Product.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { stockQuantity: 5 } })
    );
    expect(mockModels.AuditLog.create).toHaveBeenCalledTimes(1);
    expect(mockModels.Order.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { refundRequired: true } })
    );
    expect(res.body.data.request.status).toBe('restocked');
    expect(res.body.data.restock.restocked).toBe(1);
  });

  it("cannot approve the same request twice — no second stock restoration", async () => {
    // Simulates the loser of a race: the row has already moved on, so the
    // conditional update matches nothing.
    mockModels.ReturnRequest.updateMany = jest.fn(async () => ({ count: 0 }));

    const res = await request(app)
      .patch('/api/v1/returns/r1')
      .set(asAdmin())
      .send({ status: 'approved' })
      .expect(409);

    expect(res.body.message).toMatch(/already been decided/i);
    expect(mockModels.Product.update).not.toHaveBeenCalled();
    expect(mockModels.AuditLog.create).not.toHaveBeenCalled();
    expect(mockModels.Order.update).not.toHaveBeenCalled();
  });

  it("rejects a request without touching stock", async () => {
    mockModels.ReturnRequest.findUnique = async () => ({ id: 'r1', orderId: 'o1', status: 'requested' });

    const res = await request(app)
      .patch('/api/v1/returns/r1')
      .set(asAdmin())
      .send({ status: 'rejected', note: 'Outside the 7-day window' })
      .expect(200);

    expect(mockModels.ReturnRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1', status: 'requested' } })
    );
    expect(mockModels.Product.update).not.toHaveBeenCalled();
    expect(mockModels.Order.update).not.toHaveBeenCalled();
  });
});
