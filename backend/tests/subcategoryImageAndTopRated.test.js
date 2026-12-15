const request = require('supertest');
const sharp = require('sharp');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const adminToken = () => {
  const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return signAccessToken(admin);
};

describe('subcategory image upload', () => {
  let png;

  beforeAll(async () => {
    png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#c33' } }).png().toBuffer();
  });

  beforeEach(() => {
    mockModels.Category.findUnique = jest.fn(async () => ({ id: 'cat-1', isActive: true }));
    mockModels.Subcategory.findUnique = jest.fn(async () => null);
    mockModels.Subcategory.create = jest.fn(async ({ data }) => ({ id: 'sub-1', ...data }));
  });

  it('stores the uploaded image and saves its url on the subcategory', async () => {
    const res = await request(app)
      .post('/api/v1/categories/cat-1/subcategories')
      .set('Authorization', `Bearer ${adminToken()}`)
      .field('name', 'Crystal Malas')
      .attach('image', png, { filename: 'mala.png', contentType: 'image/png' })
      .expect(201);

    const { data } = mockModels.Subcategory.create.mock.calls[0][0];
    expect(data.imageUrl).toMatch(/^\/uploads\/subcategories\/[\w-]+\.webp$/);
    expect(res.body.data.imageUrl).toBe(data.imageUrl);

    // clean up the file the test wrote
    const fs = require('fs');
    const path = require('path');
    fs.unlinkSync(path.join(__dirname, '..', 'uploads', 'subcategories', path.basename(data.imageUrl)));
  });

  it('still works without an image', async () => {
    await request(app)
      .post('/api/v1/categories/cat-1/subcategories')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ name: 'Crystal Malas' })
      .expect(201);

    expect(mockModels.Subcategory.create.mock.calls[0][0].data.imageUrl).toBeNull();
  });
});

describe('GET /api/v1/products/top-rated', () => {
  const calls = {};

  beforeEach(() => {
    mockModels.Review.groupBy = jest.fn(async (args) => {
      calls.groupBy = args;
      return [
        { productId: 'p-low', _avg: { rating: 3.5 }, _count: 10 },
        { productId: 'p-top', _avg: { rating: 4.8 }, _count: 3 },
        { productId: 'p-hidden', _avg: { rating: 5 }, _count: 9 },
        { productId: 'p-mid', _avg: { rating: 3.5 }, _count: 20 }
      ];
    });
    mockModels.Product.findMany = jest.fn(async (args) => {
      calls.product = calls.product || [];
      calls.product.push(args);
      // first call: eligibility check (visibility applied in the query, so p-hidden is dropped)
      if (args.select) return [{ id: 'p-low' }, { id: 'p-top' }, { id: 'p-mid' }];
      return args.where.id.in.map((id) => ({ id, name: id, images: [] }));
    });
  });

  afterEach(() => {
    delete calls.product;
  });

  it('asks for an average rating above 3 and applies public visibility rules', async () => {
    await request(app).get('/api/v1/products/top-rated').expect(200);
    expect(calls.groupBy.having).toEqual({ rating: { _avg: { gt: 3 } } });
    const eligibility = calls.product[0].where;
    expect(eligibility.status).toEqual({ not: 'draft' });
    expect(eligibility.AND).toEqual([
      { category: { isActive: true }, OR: [{ subcategoryId: null }, { subcategory: { isActive: true } }] }
    ]);
  });

  it('ranks by rating, then review count, and skips ineligible products', async () => {
    const res = await request(app).get('/api/v1/products/top-rated').expect(200);
    const { products, pagination } = res.body.data;
    expect(products.map((p) => p.id)).toEqual(['p-top', 'p-mid', 'p-low']);
    expect(products[0].reviewSummary).toEqual({ averageRating: 4.8, totalReviews: 3 });
    expect(pagination).toEqual({ total: 3, page: 1, limit: 10, pages: 1 });
  });

  it('paginates the ranked list', async () => {
    const res = await request(app).get('/api/v1/products/top-rated?limit=2&page=2').expect(200);
    expect(res.body.data.products.map((p) => p.id)).toEqual(['p-low']);
    expect(res.body.data.pagination).toEqual({ total: 3, page: 2, limit: 2, pages: 2 });
  });

  it('accepts a custom minRating', async () => {
    await request(app).get('/api/v1/products/top-rated?minRating=4').expect(200);
    expect(calls.groupBy.having).toEqual({ rating: { _avg: { gt: 4 } } });
  });
});
