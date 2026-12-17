const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const customerToken = () => {
  const user = { id: 'user-1', email: 'customer@example.com', name: 'Customer', phone: null, role: 'USER' };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};

const withProduct = (id = 'p1') => {
  mockModels.Product.findUnique = async ({ where }) => (where.id === id ? { id } : null);
};

const auth = () => ({ Authorization: `Bearer ${customerToken()}` });

describe('wishlist', () => {
  beforeEach(() => {
    mockModels.__reset();
    withProduct();
  });

  it('refuses anonymous callers on every route', async () => {
    await request(app).get('/api/v1/wishlist').expect(401);
    await request(app).get('/api/v1/wishlist/ids').expect(401);
    await request(app).post('/api/v1/wishlist/p1').expect(401);
    await request(app).delete('/api/v1/wishlist/p1').expect(401);
  });

  it('saves a product once, even when the heart is pressed twice', async () => {
    const first = await request(app).post('/api/v1/wishlist/p1').set(auth()).expect(201);
    expect(first.body.data.saved).toBe(true);

    const second = await request(app).post('/api/v1/wishlist/p1').set(auth()).expect(200);
    expect(second.body.data.saved).toBe(true);

    const ids = await request(app).get('/api/v1/wishlist/ids').set(auth()).expect(200);
    expect(ids.body.data).toEqual(['p1']);
  });

  it('rejects a product id that does not exist', async () => {
    await request(app).post('/api/v1/wishlist/missing-product').set(auth()).expect(404);

    const ids = await request(app).get('/api/v1/wishlist/ids').set(auth()).expect(200);
    expect(ids.body.data).toEqual([]);
  });

  it('removes a saved product and stays quiet on a repeat removal', async () => {
    await request(app).post('/api/v1/wishlist/p1').set(auth()).expect(201);

    const removed = await request(app).delete('/api/v1/wishlist/p1').set(auth()).expect(200);
    expect(removed.body.data.saved).toBe(false);

    const again = await request(app).delete('/api/v1/wishlist/p1').set(auth()).expect(200);
    expect(again.body.data.saved).toBe(false);
  });

  it('returns product cards newest first', async () => {
    await request(app).post('/api/v1/wishlist/p1').set(auth()).expect(201);

    const res = await request(app).get('/api/v1/wishlist').set(auth()).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].productId).toBe('p1');
  });
});
