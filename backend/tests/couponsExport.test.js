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

const coupon = (overrides = {}) => ({
  code: 'WELCOME5',
  description: 'First order discount',
  discountType: 'percentage',
  discountValue: 5,
  maxDiscountAmount: null,
  minOrderAmount: 0,
  applicability: 'all',
  isActive: true,
  usedCount: 12,
  expiresAt: null,
  createdAt: new Date('2026-12-01T10:00:00Z'),
  ...overrides
});

describe("coupons CSV export", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Coupon.findMany = async () => [coupon()];
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
  });

  it("is admin only", async () => {
    await request(app).get('/api/v1/coupons/admin/export').expect(401);
    await request(app)
      .get('/api/v1/coupons/admin/export')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("returns the coupon report with how often each was used", async () => {
    const res = await request(app).get('/api/v1/coupons/admin/export').set(asAdmin()).expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe(
      'Code,Description,Type,Value,Max discount,Min order,Applies to,Active,Times used,Expires,Created'
    );
    expect(lines[1]).toContain('WELCOME5,First order discount,percentage,5');
    expect(lines[1]).toContain(',yes,12,');
  });

  it("neutralises a code that starts with a formula", async () => {
    mockModels.Coupon.findMany = async () => [coupon({ code: '=cmd' })];

    const res = await request(app).get('/api/v1/coupons/admin/export').set(asAdmin()).expect(200);
    expect(res.text.trim().split('\n')[1]).toContain("'=");
  });

  it("records the export in the audit trail", async () => {
    await request(app).get('/api/v1/coupons/admin/export').set(asAdmin()).expect(200);

    const { data } = mockModels.AuditLog.create.mock.calls[0][0];
    expect(data.action).toBe('coupons.export');
    expect(data.metadata.rowCount).toBe(1);
  });

  it("never caches the report", async () => {
    const res = await request(app).get('/api/v1/coupons/admin/export').set(asAdmin()).expect(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});
