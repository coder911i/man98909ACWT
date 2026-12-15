const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const token = (role) => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const as = (role) => ({ Authorization: `Bearer ${token(role)}` });

const ORDER = { id: 'order-1', orderNumber: 'AST-2026-00001' };

beforeEach(() => {
  mockModels.Order.findUnique = jest.fn(async ({ where }) => (where.id === ORDER.id ? { ...ORDER } : null));
  mockModels.Order.delete = jest.fn(async ({ where }) => ({ ...ORDER, id: where.id }));
  mockModels.Order.deleteMany = jest.fn(async ({ where }) => ({ count: where.id.in.length }));
  mockModels.Product.delete = jest.fn();
  mockModels.Product.deleteMany = jest.fn();
  mockModels.User.delete = jest.fn();
  mockModels.Address.delete = jest.fn();
  mockModels.Address.deleteMany = jest.fn();
});

describe('DELETE /api/v1/orders/:orderId', () => {
  it('requires a login', async () => {
    const res = await request(app).delete('/api/v1/orders/order-1');
    expect(res.status).toBe(401);
    expect(mockModels.Order.delete).not.toHaveBeenCalled();
  });

  it('is admin only', async () => {
    const res = await request(app).delete('/api/v1/orders/order-1').set(as('USER'));
    expect(res.status).toBe(403);
    expect(mockModels.Order.delete).not.toHaveBeenCalled();
  });

  it('answers 404 for an order that does not exist', async () => {
    const res = await request(app).delete('/api/v1/orders/missing').set(as('ADMIN'));
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Order not found');
    expect(mockModels.Order.delete).not.toHaveBeenCalled();
  });

  it('deletes the order and reports which one', async () => {
    const res = await request(app).delete('/api/v1/orders/order-1').set(as('ADMIN'));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({ id: 'order-1', orderNumber: 'AST-2026-00001' });
    expect(mockModels.Order.delete).toHaveBeenCalledWith({ where: { id: 'order-1' } });
  });

  it('removes only the order - products, users and addresses are left alone', async () => {
    await request(app).delete('/api/v1/orders/order-1').set(as('ADMIN'));
    expect(mockModels.Product.delete).not.toHaveBeenCalled();
    expect(mockModels.Product.deleteMany).not.toHaveBeenCalled();
    expect(mockModels.User.delete).not.toHaveBeenCalled();
    expect(mockModels.Address.delete).not.toHaveBeenCalled();
    expect(mockModels.Address.deleteMany).not.toHaveBeenCalled();
  });

  it('answers 404 (not 500) if the order vanishes between the lookup and the delete', async () => {
    mockModels.Order.delete = jest.fn(async () => {
      throw Object.assign(new Error('gone'), { code: 'P2025' });
    });
    const res = await request(app).delete('/api/v1/orders/order-1').set(as('ADMIN'));
    expect(res.status).toBe(404);
  });
});

describe('POST /api/v1/orders/bulk-delete', () => {
  const post = (body, role = 'ADMIN') => request(app).post('/api/v1/orders/bulk-delete').set(as(role)).send(body);

  it('requires a login', async () => {
    const res = await request(app).post('/api/v1/orders/bulk-delete').send({ orderIds: ['a'] });
    expect(res.status).toBe(401);
    expect(mockModels.Order.deleteMany).not.toHaveBeenCalled();
  });

  it('is admin only', async () => {
    const res = await post({ orderIds: ['a'] }, 'USER');
    expect(res.status).toBe(403);
    expect(mockModels.Order.deleteMany).not.toHaveBeenCalled();
  });

  it('is not mistaken for an order id by the :orderId routes', async () => {
    // "bulk-delete" must reach deleteOrders, never DELETE /:orderId
    const res = await post({ orderIds: ['a'] });
    expect(res.status).toBe(200);
    expect(mockModels.Order.delete).not.toHaveBeenCalled();
  });

  it.each([
    ['no body', undefined],
    ['no orderIds', {}],
    ['orderIds not a list', { orderIds: 'order-1' }],
    ['an empty list', { orderIds: [] }],
    ['a non-string id', { orderIds: ['order-1', 7] }],
    ['a blank id', { orderIds: ['order-1', '  '] }],
    ['a null id', { orderIds: [null] }]
  ])('rejects %s with 400 and deletes nothing', async (_label, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(mockModels.Order.deleteMany).not.toHaveBeenCalled();
  });

  it('caps one request at 200 orders', async () => {
    const ids = Array.from({ length: 201 }, (_, i) => `order-${i}`);
    const res = await post({ orderIds: ids });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/at most 200/);
    expect(mockModels.Order.deleteMany).not.toHaveBeenCalled();

    const ok = await post({ orderIds: ids.slice(0, 200) });
    expect(ok.status).toBe(200);
  });

  it('deletes the listed orders (each id once) and reports how many went', async () => {
    const res = await post({ orderIds: ['order-1', 'order-2', 'order-1'] });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ deletedCount: 2 });
    expect(res.body.message).toBe('2 orders deleted successfully');
    expect(mockModels.Order.deleteMany).toHaveBeenCalledTimes(1);
    expect(mockModels.Order.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['order-1', 'order-2'] } } });
  });

  it('uses the singular for one order', async () => {
    const res = await post({ orderIds: ['order-1'] });
    expect(res.body.message).toBe('1 order deleted successfully');
  });

  it('reports the real count when some ids no longer exist', async () => {
    mockModels.Order.deleteMany = jest.fn(async () => ({ count: 1 }));
    const res = await post({ orderIds: ['order-1', 'already-gone'] });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ deletedCount: 1 });
  });

  it('removes only orders - products, users and addresses are left alone', async () => {
    await post({ orderIds: ['order-1', 'order-2'] });
    expect(mockModels.Product.delete).not.toHaveBeenCalled();
    expect(mockModels.Product.deleteMany).not.toHaveBeenCalled();
    expect(mockModels.User.delete).not.toHaveBeenCalled();
    expect(mockModels.Address.delete).not.toHaveBeenCalled();
    expect(mockModels.Address.deleteMany).not.toHaveBeenCalled();
  });
});
