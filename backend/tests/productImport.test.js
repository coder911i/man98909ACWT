const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const { parseCsv } = require('../src/services/productImport.service');

/**
 * PRD B3 — bulk product import.
 *
 * The rules these tests pin down are the ones that make an import safe to hand to
 * a shopkeeper: a dry run writes nothing, rows are matched by SKU (never by
 * name), and one bad row does not hide the others.
 */

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};

const CSV = [
  'sku,name,price,category,stock_quantity',
  'RUD-5M-8MM,5 Mukhi Rudraksha,1200,Rudraksha,12',
  'GEM-001,Blue Sapphire,4500,Gemstones,4'
].join('\n');

describe('product import (PRD B3)', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Category.findMany = jest.fn(async () => [
      { id: 'c1', name: 'Rudraksha', slug: 'rudraksha' },
      { id: 'c2', name: 'Gemstones', slug: 'gemstones' }
    ]);
    mockModels.Subcategory.findMany = jest.fn(async () => []);
    mockModels.Product.findUnique = jest.fn(async () => null);
    mockModels.Product.create = jest.fn(async ({ data }) => ({ id: 'new', ...data }));
    mockModels.Product.update = jest.fn(async ({ data }) => ({ id: 'existing', ...data }));
    mockModels.AuditLog.create = jest.fn(async () => ({}));
  });

  it('parses quoted fields, doubled quotes and CRLF', () => {
    const rows = parseCsv('a,b\r\n"x, y","he said ""hi"""\r\n');
    expect(rows[1]).toEqual(['x, y', 'he said "hi"']);
  });

  it('requires an admin token', async () => {
    await request(app).post('/api/v1/products/admin/import').send({ csv: CSV }).expect(401);
  });

  it('is a dry run by default — nothing is written', async () => {
    const res = await request(app)
      .post('/api/v1/products/admin/import')
      .set(asAdmin())
      .send({ csv: CSV })
      .expect(200);

    expect(res.body.data.committed).toBe(false);
    expect(res.body.data.summary.create).toBe(2);
    expect(mockModels.Product.create).not.toHaveBeenCalled();
    expect(mockModels.Product.update).not.toHaveBeenCalled();
  });

  it('writes when commit is true, and updates by SKU rather than creating a duplicate', async () => {
    // The second SKU already exists.
    mockModels.Product.findUnique = jest.fn(async ({ where }) =>
      where.sku === 'GEM-001' ? { id: 'existing-gem', sku: 'GEM-001' } : null
    );

    const res = await request(app)
      .post('/api/v1/products/admin/import')
      .set(asAdmin())
      .send({ csv: CSV, commit: true })
      .expect(200);

    expect(res.body.data.committed).toBe(true);
    expect(res.body.data.summary).toMatchObject({ create: 1, update: 1 });
    expect(mockModels.Product.update).toHaveBeenCalledTimes(1);
    expect(mockModels.Product.create).toHaveBeenCalledTimes(1);
  });

  it('reports every bad row instead of stopping at the first', async () => {
    const bad = [
      'sku,name,price',
      'OK-1,Fine,100',
      ',No SKU,100',
      'BAD-2,No Price,',
      'OK-1,Duplicate SKU,100'
    ].join('\n');

    const res = await request(app)
      .post('/api/v1/products/admin/import')
      .set(asAdmin())
      .send({ csv: bad })
      .expect(200);

    const errors = res.body.data.report.filter((r) => r.action === 'error');
    expect(errors).toHaveLength(3);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5]);
  });

  it('refuses a file with no required columns', async () => {
    const res = await request(app)
      .post('/api/v1/products/admin/import')
      .set(asAdmin())
      .send({ csv: 'sku,name\nA,B' })
      .expect(400);
    expect(res.body.message).toMatch(/price/);
  });

  it('refuses an unknown category rather than dropping the product into none', async () => {
    const res = await request(app)
      .post('/api/v1/products/admin/import')
      .set(asAdmin())
      .send({ csv: 'sku,name,price,category\nX-1,Thing,10,Nonexistent' })
      .expect(200);

    const row = res.body.data.report[0];
    expect(row.action).toBe('error');
    expect(row.errors.join(' ')).toMatch(/Unknown category/);
  });

  it('audits the import', async () => {
    await request(app)
      .post('/api/v1/products/admin/import')
      .set(asAdmin())
      .send({ csv: CSV, commit: true })
      .expect(200);

    expect(mockModels.AuditLog.create).toHaveBeenCalled();
  });
});
