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

const row = (overrides = {}) => ({
  name: 'Asha Sharma',
  email: 'asha@example.com',
  phone: '9876543210',
  role: 'USER',
  phoneVerified: true,
  createdAt: new Date('2026-12-01T10:00:00Z'),
  ...overrides
});

describe("customers CSV export", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.User.findMany = async () => [row()];
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
  });

  it("is admin only", async () => {
    await request(app).get('/api/v1/users/admin/export').expect(401);
    await request(app)
      .get('/api/v1/users/admin/export')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("returns a CSV attachment with the customer header", async () => {
    const res = await request(app).get('/api/v1/users/admin/export').set(asAdmin()).expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('filename="customers.csv"');

    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe('Name,Email,Phone,Role,Phone verified,Joined');
    expect(lines[1]).toContain('Asha Sharma,asha@example.com,9876543210,USER,yes');
  });

  it("never selects a password or a token", async () => {
    mockModels.User.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/users/admin/export').set(asAdmin()).expect(200);

    const select = mockModels.User.findMany.mock.calls[0][0].select;
    expect(select).not.toHaveProperty('password');
    expect(select).not.toHaveProperty('refreshTokens');
    expect(Object.keys(select).sort()).toEqual(
      ['createdAt', 'email', 'name', 'phone', 'phoneVerified', 'role']
    );
  });

  it("neutralises a name that starts with a formula", async () => {
    mockModels.User.findMany = async () => [row({ name: '=cmd|calc' })];

    const res = await request(app).get('/api/v1/users/admin/export').set(asAdmin()).expect(200);
    const line = res.text.trim().split('\n')[1];

    expect(line).not.toMatch(/(^|,)"?=/);
    expect(line).toContain("'=");
  });

  it("records the export in the audit trail", async () => {
    await request(app).get('/api/v1/users/admin/export').set(asAdmin()).expect(200);

    const { data } = mockModels.AuditLog.create.mock.calls[0][0];
    expect(data.action).toBe('users.export');
    expect(data.metadata.rowCount).toBe(1);
  });

  it("never caches a file full of customer data", async () => {
    const res = await request(app).get('/api/v1/users/admin/export').set(asAdmin()).expect(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});
