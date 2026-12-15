// The coupon maths is tested elsewhere; here it only records what it was asked to discount.
jest.mock('../src/services/coupon.service', () => ({
  resolveCouponDiscount: jest.fn(async () => ({ coupon: { code: 'SAVE10', discountType: 'percentage', discountValue: 10 }, discountAmount: 0 })),
  consumeCoupon: jest.fn()
}));

const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const { resolveCouponDiscount } = require('../src/services/coupon.service');

const token = (role) => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const admin = () => ({ Authorization: `Bearer ${token('ADMIN')}` });

const PRODUCT_ID = '3f2a9b1c-1111-4222-8333-444455556666';
const baseChoices = [{ label: 'Loose', priceDelta: 0 }, { label: 'Ring › Silver › RD1', priceDelta: 8000 }];

beforeEach(() => {
  mockModels.Product.findUnique = jest.fn(async () => ({ id: PRODUCT_ID }));
  mockModels.ProductOptionGroup.create = jest.fn(async ({ data }) => ({ id: 'new', ...data, choices: [] }));
  mockModels.ProductOptionGroup.findUnique = jest.fn(async () => ({ id: 'g1', name: 'Ring size', productId: PRODUCT_ID }));
  mockModels.ProductOptionGroup.update = jest.fn(async () => ({}));
  mockModels.ProductOptionChoice.deleteMany = jest.fn(async () => ({}));
  mockModels.ProductOptionChoice.createMany = jest.fn(async () => ({}));
});

describe('POST /products/:id/options - "show only when" condition', () => {
  const post = (body) => request(app).post(`/api/v1/products/${PRODUCT_ID}/options`).set(admin()).send(body);
  const group = { name: 'Ring size', choices: [{ label: '6', priceDelta: 0 }] };

  it('saves a condition: the group applies only when the Style choice is under "Ring"', async () => {
    await post({ ...group, isRequired: true, showWhenGroup: ' Style › Metal › Design ', showWhenPath: ' Ring ' }).expect(201);
    expect(mockModels.ProductOptionGroup.create.mock.calls[0][0].data).toMatchObject({
      name: 'Ring size',
      isRequired: true,
      showWhenGroup: 'Style › Metal › Design',
      showWhenPath: 'Ring'
    });
  });

  it('stores no condition when none is given (existing behaviour)', async () => {
    await post(group).expect(201);
    const data = mockModels.ProductOptionGroup.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('showWhenGroup');
    expect(data).not.toHaveProperty('showWhenPath');
  });

  it('needs both halves of a condition, and not a group depending on itself', async () => {
    const both = await post({ ...group, showWhenGroup: 'Style' }).expect(400);
    expect(both.body.message).toMatch(/must be given together/);
    await post({ ...group, showWhenPath: 'Ring' }).expect(400);
    const self = await post({ ...group, showWhenGroup: 'ring SIZE', showWhenPath: 'Ring' }).expect(400);
    expect(self.body.message).toMatch(/cannot depend on itself/);
    await post({ ...group, showWhenGroup: 'x'.repeat(101), showWhenPath: 'Ring' }).expect(400);
    expect(mockModels.ProductOptionGroup.create).not.toHaveBeenCalled();
  });

  it('rejects a price that is not a number', async () => {
    const res = await post({ name: 'Metal', choices: [{ label: 'Gold', priceDelta: 'abc' }] }).expect(400);
    expect(res.body.message).toMatch(/priceDelta must be a number/);
  });

  it('stays admin-only', async () => {
    await request(app).post(`/api/v1/products/${PRODUCT_ID}/options`).send(group).expect(401);
    await request(app).post(`/api/v1/products/${PRODUCT_ID}/options`).set({ Authorization: `Bearer ${token('USER')}` }).send(group).expect(403);
  });
});

describe('PUT /options/:groupId - condition', () => {
  const put = (body) => request(app).put('/api/v1/options/g1').set(admin()).send(body);
  const updated = () => mockModels.ProductOptionGroup.update.mock.calls[0][0].data;

  it('sets, changes and clears the condition', async () => {
    await put({ showWhenGroup: 'Style', showWhenPath: 'Ring' }).expect(200);
    expect(updated()).toMatchObject({ showWhenGroup: 'Style', showWhenPath: 'Ring' });

    mockModels.ProductOptionGroup.update.mockClear();
    await put({ showWhenGroup: '', showWhenPath: '' }).expect(200);
    expect(updated()).toMatchObject({ showWhenGroup: null, showWhenPath: null });
  });

  it('leaves the condition alone when the request does not mention it', async () => {
    await put({ name: 'Ring size', isRequired: true }).expect(200);
    expect(updated()).not.toHaveProperty('showWhenGroup');
    expect(updated()).not.toHaveProperty('showWhenPath');
  });

  it('checks the condition against the group\'s (possibly new) name', async () => {
    await put({ name: 'Style', showWhenGroup: 'style', showWhenPath: 'Ring' }).expect(400);
    await put({ showWhenGroup: 'Style' }).expect(400);
  });

  it('replaces the choices as before, rejecting bad prices', async () => {
    await put({ choices: baseChoices }).expect(200);
    expect(mockModels.ProductOptionChoice.createMany.mock.calls[0][0].data).toHaveLength(2);
    await put({ choices: [{ label: 'X', priceDelta: 'nope' }] }).expect(400);
  });
});

describe('POST /coupons/validate - priced with the chosen options, like the order', () => {
  const groups = [
    {
      id: 'g-style',
      productId: PRODUCT_ID,
      name: 'Style',
      selectionType: 'single',
      isRequired: true,
      choices: [{ id: 'loose', label: 'Loose', priceDelta: 0 }, { id: 'ring', label: 'Ring › Silver › RD1', priceDelta: 8000 }]
    },
    {
      id: 'g-size',
      productId: PRODUCT_ID,
      name: 'Ring size',
      selectionType: 'single',
      isRequired: true,
      showWhenGroup: 'Style',
      showWhenPath: 'Ring',
      choices: [{ id: 's6', label: '6', priceDelta: 0 }]
    }
  ];
  const validate = (items) => request(app).post('/api/v1/coupons/validate').send({ code: 'SAVE10', items });

  beforeEach(() => {
    resolveCouponDiscount.mockClear();
    mockModels.Product.findMany = jest.fn(async () => [{ id: PRODUCT_ID, categoryId: 'c1', price: 1000, name: 'Ruby' }]);
    mockModels.ProductOptionGroup.findMany = jest.fn(async () => groups);
  });

  it('discounts the whole line: (price + options) x quantity', async () => {
    const res = await validate([{ productId: PRODUCT_ID, quantity: 2, selectedChoiceIds: ['ring', 's6'] }]).expect(200);
    expect(resolveCouponDiscount.mock.calls[0][2]).toEqual([{ productId: PRODUCT_ID, categoryId: 'c1', lineTotal: 18000 }]);
    expect(res.body.data.subtotal).toBe(18000);
  });

  it('without options it is still price x quantity (and does not insist on required ones yet)', async () => {
    const res = await validate([{ productId: PRODUCT_ID, quantity: 3 }]).expect(200);
    expect(resolveCouponDiscount.mock.calls[0][2][0].lineTotal).toBe(3000);
    expect(res.body.data.subtotal).toBe(3000);
  });

  it('rejects a choice that does not apply or does not belong to the product', async () => {
    await validate([{ productId: PRODUCT_ID, quantity: 1, selectedChoiceIds: ['loose', 's6'] }]).expect(400);
    await validate([{ productId: PRODUCT_ID, quantity: 1, selectedChoiceIds: ['not-mine'] }]).expect(400);
    expect(resolveCouponDiscount).not.toHaveBeenCalled();
  });
});
