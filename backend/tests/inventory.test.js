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

describe('admin inventory', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findMany = async () => [];
    mockModels.Product.count = async () => 0;
    mockModels.Product.update = async ({ where, data }) => ({ id: where.id, ...data });
  });

  it('is closed to anonymous and non-admin callers', async () => {
    await request(app).get('/api/v1/products/admin/inventory').expect(401);
    await request(app)
      .get('/api/v1/products/admin/inventory')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
    await request(app).patch('/api/v1/products/admin/inventory').set(asAdmin()).send({ updates: [] }).expect(400);
  });

  it('filters low stock and out of stock with the same threshold the badge uses', async () => {
    mockModels.Product.findMany = jest.fn(async () => []);
    await request(app).get('/api/v1/products/admin/inventory?filter=low').set(asAdmin()).expect(200);

    const { where } = mockModels.Product.findMany.mock.calls[0][0];
    expect(where.stockQuantity).toEqual({ gt: 0, lte: 5 });
  });

  it('filters out-of-stock products', async () => {
    mockModels.Product.findMany = jest.fn(async () => []);
    await request(app).get('/api/v1/products/admin/inventory?filter=out').set(asAdmin()).expect(200);

    const { where } = mockModels.Product.findMany.mock.calls[0][0];
    expect(where.stockQuantity).toEqual({ lte: 0 });
  });

  it('searches by name or slug and returns a summary', async () => {
    mockModels.Product.findMany = jest.fn(async () => []);
    mockModels.Product.count = jest.fn(async () => 0);

    const res = await request(app)
      .get('/api/v1/products/admin/inventory?search=rudraksha')
      .set(asAdmin())
      .expect(200);

    const { where } = mockModels.Product.findMany.mock.calls[0][0];
    expect(where.OR).toHaveLength(2);
    expect(res.body.data).toMatchObject({ lowStockThreshold: 5, summary: { low: 0, out: 0 } });
  });

  it('rejects a malformed, oversized or contradictory batch before writing anything', async () => {
    const update = jest.fn();
    mockModels.Product.update = update;

    await request(app).patch('/api/v1/products/admin/inventory').set(asAdmin()).send({}).expect(400);
    await request(app)
      .patch('/api/v1/products/admin/inventory')
      .set(asAdmin())
      .send({ updates: [{ id: 'p1', stockQuantity: -1 }] })
      .expect(400);
    await request(app)
      .patch('/api/v1/products/admin/inventory')
      .set(asAdmin())
      .send({ updates: [{ id: 'p1', stockQuantity: 1 }, { id: 'p1', stockQuantity: 2 }] })
      .expect(400);
    await request(app)
      .patch('/api/v1/products/admin/inventory')
      .set(asAdmin())
      .send({ updates: Array.from({ length: 101 }, (_, i) => ({ id: `p${i}`, stockQuantity: 1 })) })
      .expect(400);

    expect(update).not.toHaveBeenCalled();
  });

  it('refuses to write when a product id does not exist', async () => {
    mockModels.Product.findMany = async () => [{ id: 'p1' }];
    const update = jest.fn();
    mockModels.Product.update = update;

    const res = await request(app)
      .patch('/api/v1/products/admin/inventory')
      .set(asAdmin())
      .send({ updates: [{ id: 'p1', stockQuantity: 4 }, { id: 'ghost', stockQuantity: 1 }] })
      .expect(404);

    expect(res.body.message).toMatch(/ghost/);
    expect(update).not.toHaveBeenCalled();
  });

  it('applies a valid batch and returns the updated rows', async () => {
    mockModels.Product.findMany = async () => [{ id: 'p1' }, { id: 'p2' }];
    mockModels.Product.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));

    const res = await request(app)
      .patch('/api/v1/products/admin/inventory')
      .set(asAdmin())
      .send({ updates: [{ id: 'p1', stockQuantity: 9 }, { id: 'p2', stockQuantity: 0 }] })
      .expect(200);

    expect(res.body.data.updated).toHaveLength(2);
    expect(res.body.data.updated[0]).toMatchObject({ id: 'p1', stockQuantity: 9 });
    expect(mockModels.Product.update).toHaveBeenCalledTimes(2);
  });
});
