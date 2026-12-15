const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

// The admin check reads the user row, so register one and sign a real token.
const adminToken = () => {
  const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return signAccessToken(admin);
};

describe('category visibility (admin hide switch)', () => {
  const calls = {};

  beforeEach(() => {
    mockModels.Category.findMany = jest.fn(async (args) => {
      calls.category = args;
      return [];
    });
    mockModels.Subcategory.findMany = jest.fn(async (args) => {
      calls.subcategory = args;
      return [];
    });
    mockModels.Product.findMany = jest.fn(async (args) => {
      calls.product = args;
      return [];
    });
    mockModels.Product.count = jest.fn(async () => 0);
  });

  it('public category list only asks for active categories and subcategories', async () => {
    await request(app).get('/api/v1/categories').expect(200);
    expect(calls.category.where).toEqual({ isActive: true });
    expect(calls.category.include.subcategories).toEqual({ where: { isActive: true } });
  });

  it('admin category list includes hidden ones', async () => {
    await request(app).get('/api/v1/categories').set('Authorization', `Bearer ${adminToken()}`).expect(200);
    expect(calls.category.where).toEqual({});
    expect(calls.category.include.subcategories).toBe(true);
  });

  it('public product list excludes products under a hidden category or subcategory', async () => {
    await request(app).get('/api/v1/products?search=rudraksha').expect(200);
    const { where } = calls.product;
    expect(where.AND).toEqual([
      { category: { isActive: true }, OR: [{ subcategoryId: null }, { subcategory: { isActive: true } }] }
    ]);
    // the search OR must not have been overwritten by the visibility OR
    expect(where.OR.length).toBeGreaterThan(0);
  });

  it('admin product list is not filtered by visibility', async () => {
    await request(app).get('/api/v1/products').set('Authorization', `Bearer ${adminToken()}`).expect(200);
    expect(calls.product.where.AND).toBeUndefined();
  });

  it('a product in a hidden category is a 404 for the public but visible to admins', async () => {
    const product = {
      id: 'p1',
      slug: 'p1',
      name: 'Hidden thing',
      category: { isActive: false },
      subcategory: null,
      images: [],
      optionGroups: []
    };
    mockModels.Product.findUnique = jest.fn(async () => product);

    await request(app).get('/api/v1/products/p1').expect(404);
    // Admins get past the visibility gate (the review lookup after it isn't mocked here).
    const adminRes = await request(app).get('/api/v1/products/p1').set('Authorization', `Bearer ${adminToken()}`);
    expect(adminRes.status).not.toBe(404);
  });

  it('hidden-list reports hidden categories and subcategories of hidden parents', async () => {
    mockModels.Category.findMany = async () => [{ slug: 'tulsi', name: 'Tulsi' }];
    mockModels.Subcategory.findMany = async (args) => {
      calls.subcategory = args;
      return [{ slug: 'beads', name: 'Beads', category: { slug: 'tulsi' } }];
    };

    const res = await request(app).get('/api/v1/categories/hidden-list').expect(200);
    expect(res.body.data.categories).toEqual([{ slug: 'tulsi', name: 'Tulsi' }]);
    expect(res.body.data.subcategories).toEqual([{ slug: 'beads', name: 'Beads', categorySlug: 'tulsi' }]);
    expect(calls.subcategory.where.OR).toEqual([{ isActive: false }, { category: { isActive: false } }]);
  });
});
