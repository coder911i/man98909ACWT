const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const other = { id: 'admin-2', email: 'second@example.com', name: 'Second', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };

const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, other, customer].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};
const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

describe("role management", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.User.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.User.count = jest.fn(async () => 2);
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
  });

  it("is admin only", async () => {
    await request(app).patch('/api/v1/users/user-1/role').send({ role: 'ADMIN' }).expect(401);
    await request(app)
      .patch('/api/v1/users/user-1/role')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .send({ role: 'ADMIN' })
      .expect(403);
  });

  it("rejects an unknown role", async () => {
    await request(app).patch('/api/v1/users/user-1/role').set(asAdmin()).send({ role: 'SUPERUSER' }).expect(400);
    expect(mockModels.User.update).not.toHaveBeenCalled();
  });

  it("refuses to change your own role", async () => {
    const res = await request(app)
      .patch('/api/v1/users/admin-1/role')
      .set(asAdmin())
      .send({ role: 'USER' })
      .expect(400);

    expect(res.body.message).toMatch(/your own role/i);
    expect(mockModels.User.update).not.toHaveBeenCalled();
  });

  it("refuses to demote the last remaining admin", async () => {
    mockModels.User.findUnique = async () => ({ id: 'admin-2', role: 'ADMIN', email: 'second@example.com' });
    mockModels.User.count = jest.fn(async () => 1);

    const res = await request(app)
      .patch('/api/v1/users/admin-2/role')
      .set(asAdmin())
      .send({ role: 'USER' })
      .expect(409);

    expect(res.body.message).toMatch(/only admin account/i);
    expect(mockModels.User.update).not.toHaveBeenCalled();
  });

  it("promotes a customer and writes an audit row", async () => {
    mockModels.User.findUnique = async () => ({ id: 'user-1', role: 'USER', email: 'c@example.com' });

    const res = await request(app)
      .patch('/api/v1/users/user-1/role')
      .set(asAdmin())
      .send({ role: 'ASTROLOGER' })
      .expect(200);

    expect(res.body.data.user.role).toBe('ASTROLOGER');

    const { data } = mockModels.AuditLog.create.mock.calls[0][0];
    expect(data.action).toBe('user.role_changed');
    expect(data.metadata).toMatchObject({ from: 'USER', to: 'ASTROLOGER' });
  });

  it("is a no-op when the role already matches", async () => {
    mockModels.User.findUnique = async () => ({ id: 'user-1', role: 'USER', email: 'c@example.com' });

    await request(app).patch('/api/v1/users/user-1/role').set(asAdmin()).send({ role: 'USER' }).expect(200);

    expect(mockModels.User.update).not.toHaveBeenCalled();
    expect(mockModels.AuditLog.create).not.toHaveBeenCalled();
  });
});
