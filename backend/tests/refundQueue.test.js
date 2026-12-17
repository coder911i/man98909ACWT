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

describe("refund queue", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findMany = jest.fn(async () => []);
    mockModels.Order.count = jest.fn(async () => 0);
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
  });

  it("is admin only", async () => {
    await request(app).get('/api/v1/orders/admin/refunds').expect(401);
    await request(app)
      .get('/api/v1/orders/admin/refunds')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
    await request(app).patch('/api/v1/orders/admin/refunds/o1').set(asAdmin()).send({}).expect(404);
  });

  it("lists only the orders still waiting for their money back", async () => {
    await request(app).get('/api/v1/orders/admin/refunds').set(asAdmin()).expect(200);

    const { where, orderBy } = mockModels.Order.findMany.mock.calls[0][0];
    expect(where).toEqual({ refundRequired: true });
    expect(orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
  });

  it("records a refund, clears the flag and writes an audit row", async () => {
    mockModels.Order.findUnique = async () => ({ id: 'o1', refundRequired: true });
    mockModels.Order.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));

    const res = await request(app)
      .patch('/api/v1/orders/admin/refunds/o1')
      .set(asAdmin())
      .send({ note: 'NEFT UTR 4471' })
      .expect(200);

    expect(mockModels.Order.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { refundRequired: false } })
    );
    expect(mockModels.AuditLog.create).toHaveBeenCalledTimes(1);

    const { data } = mockModels.AuditLog.create.mock.calls[0][0];
    expect(data.action).toBe('order.refund_recorded');
    expect(data.entityId).toBe('o1');
    expect(data.metadata.note).toBe('NEFT UTR 4471');
    expect(res.body.data.order.refundRequired).toBe(false);
  });

  it("refuses to record a refund for an order that is not waiting for one", async () => {
    mockModels.Order.findUnique = async () => ({ id: 'o1', refundRequired: false });
    const update = jest.fn();
    mockModels.Order.update = update;

    const res = await request(app)
      .patch('/api/v1/orders/admin/refunds/o1')
      .set(asAdmin())
      .send({})
      .expect(409);

    expect(res.body.message).toMatch(/not awaiting a refund/i);
    expect(update).not.toHaveBeenCalled();
    expect(mockModels.AuditLog.create).not.toHaveBeenCalled();
  });
});
