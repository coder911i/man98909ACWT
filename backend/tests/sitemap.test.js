const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');

/**
 * PRD Phase E — the sitemap must be generated from the database.
 *
 * The committed public/sitemap.xml was a hand-written list with a hard-coded
 * lastmod, so every product added after it was written was invisible to a crawler.
 */

beforeEach(() => {
  mockModels.__reset();
  mockModels.Product.findMany = jest.fn(async () => [
    { slug: '5-mukhi-rudraksha', id: 'p1', updatedAt: new Date('2026-12-01') }
  ]);
  mockModels.Category.findMany = jest.fn(async () => [
    { slug: 'rudraksha', updatedAt: new Date('2026-11-20') }
  ]);
  mockModels.Subcategory.findMany = jest.fn(async () => [
    { slug: 'by-mukhi', categoryId: 'c1', updatedAt: new Date('2026-11-21') }
  ]);
});

describe('dynamic sitemap (PRD Phase E)', () => {
  it('is served as XML, publicly', async () => {
    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    expect(res.headers['content-type']).toMatch(/xml/);
    expect(res.text).toContain('<urlset');
  });

  it('lists products that exist right now', async () => {
    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    expect(res.text).toContain('/product/5-mukhi-rudraksha');
  });

  it('lists categories and subcategories', async () => {
    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    expect(res.text).toContain('/category/rudraksha');
    expect(res.text).toContain('/subcategory/by-mukhi');
  });

  it('carries a real lastmod from the row, not a fixed date', async () => {
    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    expect(res.text).toContain('<lastmod>2026-12-01</lastmod>');
  });

  it('only asks for active rows — a hidden product must not be published', async () => {
    await request(app).get('/api/v1/sitemap.xml').expect(200);

    const where = mockModels.Product.findMany.mock.calls[0][0].where;
    expect(where.isActive).toBe(true);
  });

  it('includes the fixed pages that must never disappear', async () => {
    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    ['/', '/About', '/contact', '/Privacy', '/refund-Policy'].forEach((path) => {
      expect(res.text).toContain(`<loc>https://astrologicalsolutions.in${path}</loc>`);
    });
  });

  it('escapes XML rather than emitting a broken document', async () => {
    mockModels.Product.findMany = jest.fn(async () => [
      { slug: 'bead&co', id: 'p2', updatedAt: new Date('2026-12-02') }
    ]);

    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    // An unescaped & makes the whole sitemap invalid and Google rejects it.
    expect(res.text).toContain('bead&amp;co');
    expect(res.text).not.toContain('bead&co');
  });

  it('sets a cache header so a crawler cannot hammer the database', async () => {
    const res = await request(app).get('/api/v1/sitemap.xml').expect(200);
    expect(res.headers['cache-control']).toMatch(/max-age=\d+/);
  });
});
