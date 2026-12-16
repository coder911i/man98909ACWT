const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const cartService = require('../src/services/cart.service');

const customerToken = () => {
  const user = { id: 'user-1', email: 'customer@example.com', name: 'Customer', phone: null, role: 'USER' };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};

const auth = () => ({ Authorization: `Bearer ${customerToken()}` });

/**
 * Stateful stand-ins for the two cart delegates.
 *
 * The shared genericDelegate returns empty results and keeps no state, which is
 * useless here: the whole point of the merge is what happens to existing rows.
 */
const installCartFakes = () => {
  let seq = 0;
  const carts = [];
  let items = [];

  mockModels.Cart = {
    findUnique: async ({ where }) => carts.find((c) => c.userId === where.userId) || null,
    create: async ({ data }) => {
      const cart = { id: `cart-${++seq}`, userId: data.userId };
      carts.push(cart);
      return cart;
    }
  };

  mockModels.CartItem = {
    findMany: async ({ where }) => items.filter((i) => i.cartId === where.cartId),
    create: async ({ data }) => {
      const row = { id: `item-${++seq}`, ...data };
      items.push(row);
      return row;
    },
    update: async ({ where, data }) => {
      const row = items.find((i) => i.id === where.id);
      Object.assign(row, data);
      return row;
    },
    deleteMany: async ({ where }) => {
      items = items.filter((i) => i.cartId !== where.cartId);
      return { count: 0 };
    }
  };

  mockModels.Product.findMany = async ({ where }) => {
    const ids = (where && where.id && where.id.in) || [];
    return ids
      .filter((id) => id.startsWith('ok-') || id.startsWith('stock-'))
      .map((id) => ({ id, stockQuantity: id.startsWith('stock-') ? 2 : 10, status: 'published' }));
  };

  return () => items;
};

describe('cart line identity', () => {
  it('treats the same choices in a different order as one line', () => {
    expect(cartService.lineKeyFor('p1', ['b', 'a'])).toBe(cartService.lineKeyFor('p1', ['a', 'b']));
  });

  it('treats different choices as different lines', () => {
    expect(cartService.lineKeyFor('p1', ['a'])).not.toBe(cartService.lineKeyFor('p1', ['b']));
  });

  it('collapses duplicate choice ids', () => {
    expect(cartService.choiceStringFor(['a', 'a', 'b'])).toBe('a,b');
  });
});

describe('cart quantity clamp', () => {
  it('never returns zero or negative', () => {
    expect(cartService.clampQuantity(0, 10)).toBe(1);
    expect(cartService.clampQuantity(-5, 10)).toBe(1);
  });

  it('caps at available stock', () => {
    expect(cartService.clampQuantity(9, 3)).toBe(3);
  });

  it('falls back to the hard ceiling when stock is unknown', () => {
    expect(cartService.clampQuantity(500, undefined)).toBe(cartService.MAX_QUANTITY);
  });
});

describe('POST /cart/merge', () => {
  let readItems;

  beforeEach(() => {
    mockModels.__reset();
    readItems = installCartFakes();
  });

  it('refuses anonymous callers', async () => {
    await request(app).post('/api/v1/cart/merge').send({ items: [] }).expect(401);
  });

  it('rejects a non-array items payload', async () => {
    await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({ items: 'nope' })
      .expect(400);
  });

  it('adds a new line', async () => {
    const res = await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({ items: [{ productId: 'ok-1', choiceIds: ['a'], quantity: 2 }] })
      .expect(200);

    expect(res.body.data.merged).toBe(1);
    expect(readItems()).toHaveLength(1);
    expect(readItems()[0].quantity).toBe(2);
  });

  it('adds quantities when the same line arrives twice', async () => {
    await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({ items: [{ productId: 'ok-1', choiceIds: ['a'], quantity: 2 }] })
      .expect(200);

    await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({ items: [{ productId: 'ok-1', choiceIds: ['a'], quantity: 3 }] })
      .expect(200);

    expect(readItems()).toHaveLength(1);
    expect(readItems()[0].quantity).toBe(5);
  });

  it('keeps different choices as separate lines', async () => {
    await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({
        items: [
          { productId: 'ok-1', choiceIds: ['a'], quantity: 1 },
          { productId: 'ok-1', choiceIds: ['b'], quantity: 1 }
        ]
      })
      .expect(200);

    expect(readItems()).toHaveLength(2);
  });

  it('caps at stock and reports the cap', async () => {
    const res = await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({ items: [{ productId: 'stock-1', choiceIds: [], quantity: 9 }] })
      .expect(200);

    expect(readItems()[0].quantity).toBe(2);
    expect(res.body.data.capped).toHaveLength(1);
    expect(res.body.data.capped[0].kept).toBe(2);
  });

  it('drops a product that is no longer sellable', async () => {
    const res = await request(app)
      .post('/api/v1/cart/merge')
      .set(auth())
      .send({ items: [{ productId: 'gone-1', choiceIds: [], quantity: 1 }] })
      .expect(200);

    expect(readItems()).toHaveLength(0);
    expect(res.body.data.dropped).toHaveLength(1);
  });
});
