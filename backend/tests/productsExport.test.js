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

const product = (overrides = {}) => ({
  name: '5 Mukhi Rudraksha',
  slug: '5-mukhi',
  category: { name: 'Rudraksha' },
  subcategory: null,
  price: 1200,
  mrp: 1500,
  stockQuantity: 8,
  status: 'active',
  isFeatured: true,
  mukhiCount: 5,
  material: 'Rudraksha, thread',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  ...overrides
});

describe("products CSV export", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findMany = async () => [product()];
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
  });

  it("is admin only", async () => {
    await request(app).get('/api/v1/products/admin/export').expect(401);
    await request(app)
      .get('/api/v1/products/admin/export')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("returns a CSV attachment with the catalogue header", async () => {
    const res = await request(app).get('/api/v1/products/admin/export').set(asAdmin()).expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('filename="products.csv"');

    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe(
      'Name,Slug,Category,Subcategory,Price,MRP,Stock,Status,Featured,Mukhi,Material,Created'
    );
    expect(lines[1]).toContain('5 Mukhi Rudraksha,5-mukhi,Rudraksha,,1200,1500,8,active,yes,5');
  });

  it("neutralises a product name that starts with a formula", async () => {
    mockModels.Product.findMany = async () => [product({ name: '=HYPERLINK("http://x")' })];

    const res = await request(app).get('/api/v1/products/admin/export').set(asAdmin()).expect(200);
    const row = res.text.trim().split('\n')[1];

    expect(row).not.toMatch(/(^|,)"?=/);
    expect(row).toContain("'=");
  });

  it("quotes a name that contains a comma", async () => {
    mockModels.Product.findMany = async () => [product({ name: 'Bead, large' })];

    const res = await request(app).get('/api/v1/products/admin/export').set(asAdmin()).expect(200);
    expect(res.text).toContain('"Bead, large"');
  });

  it("records the export in the audit trail", async () => {
    await request(app).get('/api/v1/products/admin/export').set(asAdmin()).expect(200);

    const { data } = mockModels.AuditLog.create.mock.calls[0][0];
    expect(data.action).toBe('products.export');
    expect(data.metadata.rowCount).toBe(1);
  });

  it("never caches a file that describes the catalogue", async () => {
    const res = await request(app).get('/api/v1/products/admin/export').set(asAdmin()).expect(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });

  it("orders newest first with a stable tiebreaker", async () => {
    mockModels.Product.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/products/admin/export').set(asAdmin()).expect(200);
    expect(mockModels.Product.findMany.mock.calls[0][0].orderBy).toEqual([
      { createdAt: 'desc' },
      { id: 'desc' }
    ]);
  });
});
