const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H1.4: Best Sellers, auto or manual with an admin override and a count.
 *
 * The ranking is decided server-side so there is one definition of "best seller"
 * rather than one per surface. These tests pin the merge rules:
 *   pinned products lead, auto ranking fills the rest, nothing is duplicated.
 */
describe('best sellers (PRD H1.4)', () => {
  let pinned;
  let ranked;

  beforeEach(() => {
    mockModels.__reset();
    pinned = [];
    ranked = [];

    mockModels.Product.findMany = jest.fn(async ({ where }) => {
      // The pinned query filters on isBestSeller; the auto query filters on id.
      if (where && where.isBestSeller) return pinned;
      if (where && where.id && where.id.in) {
        return ranked.filter((p) => where.id.in.includes(p.id));
      }
      return [];
    });

    mockModels.OrderItem.groupBy = jest.fn(async () => ranked.map((p, i) => ({
      productId: p.id,
      _sum: { quantity: 100 - i }
    })));
  });

  const product = (id) => ({ id, name: `P ${id}`, slug: id, price: 100, images: [] });

  it('is public — the homepage needs it without a login', async () => {
    await request(app).get('/api/v1/products/best-sellers').expect(200);
  });

  it('leads with admin-pinned products', async () => {
    pinned = [product('pinned-1')];
    ranked = [product('auto-1')];

    const res = await request(app).get('/api/v1/products/best-sellers?limit=4').expect(200);
    expect(res.body.data.products[0].id).toBe('pinned-1');
    expect(res.body.data.products[1].id).toBe('auto-1');
  });

  it('fills the rest from units sold when nothing is pinned', async () => {
    ranked = [product('a'), product('b')];

    const res = await request(app).get('/api/v1/products/best-sellers?limit=2').expect(200);
    expect(res.body.data.products.map((p) => p.id)).toEqual(['a', 'b']);
    expect(res.body.data.mode).toBe('auto');
  });

  it('never repeats a product that is both pinned and ranked', async () => {
    pinned = [product('same')];
    ranked = [product('same')];

    const res = await request(app).get('/api/v1/products/best-sellers?limit=4').expect(200);
    const ids = res.body.data.products.map((p) => p.id);
    expect(ids.filter((id) => id === 'same')).toHaveLength(1);
  });

  it('mode=manual ignores the sales ranking entirely', async () => {
    pinned = [product('pinned-1')];
    ranked = [product('auto-1')];

    const res = await request(app).get('/api/v1/products/best-sellers?mode=manual').expect(200);
    expect(res.body.data.products.map((p) => p.id)).toEqual(['pinned-1']);
    expect(res.body.data.mode).toBe('manual');
  });

  it('respects the limit and clamps it to a sane range', async () => {
    pinned = [];
    ranked = Array.from({ length: 30 }, (_, i) => product(`p${i}`));

    const res = await request(app).get('/api/v1/products/best-sellers?limit=999').expect(200);
    expect(res.body.data.products.length).toBeLessThanOrEqual(24);
  });
});
