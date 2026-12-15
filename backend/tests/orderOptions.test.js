jest.mock('../src/services/notification.service', () => ({ sendOrderStatusEmail: jest.fn(async () => {}), notifyOrderStatus: jest.fn(async () => {}) }));

const mockModels = require('./helpers/mockModels');
const orderService = require('../src/services/order.service');
const { standardGroups } = require('../src/services/productOptions/standardOptions');

const PRODUCT = { id: 'p1', name: 'Blue Sapphire', price: 5000, status: 'active', stockQuantity: 10, categoryId: 'c1', category: { isActive: true }, subcategory: null };

// groups with ids, as the database returns them
const groups = standardGroups('gemstone').map((g, gi) => ({
  ...g,
  id: `g${gi}`,
  productId: 'p1',
  choices: g.choices.map((c, ci) => ({ ...c, id: `g${gi}c${ci}` }))
}));
const idOf = (label) => groups.flatMap((g) => g.choices).find((c) => c.label === label).id;

let tx;
beforeEach(() => {
  tx = {
    product: { findMany: jest.fn(async () => [{ ...PRODUCT }]), update: jest.fn(async () => ({})) },
    productOptionGroup: { findMany: jest.fn(async () => groups) },
    user: { findUnique: jest.fn(async () => null) },
    order: { count: jest.fn(async () => 7), create: jest.fn(async ({ data }) => ({ id: 'o1', ...data })) }
  };
  mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));
  mockModels.StoreSettings.findUnique = jest.fn(async () => null); // no shipping / COD charges
  mockModels.OrderTracking.create = jest.fn(async () => ({}));
  // the buyer's own address, somewhere we deliver
  mockModels.Address.findUnique = jest.fn(async () => ({ uuid: 'a1', userId: 'u1', pincode: '110001' }));
});

const place = (items) => orderService.createOrder('u1', { items, addressId: 'a1', paymentMethod: 'cod' }); // COD needs an account
const created = () => tx.order.create.mock.calls[0][0].data;

describe('createOrder charges the chosen options', () => {
  it('2 x (silver ring RD1, size 6, both certificates) = the whole configuration, twice', async () => {
    const ids = ['Ring › Silver › RD1', '6', 'General certificate', 'X-ray certificate'].map(idOf);
    await place([{ productId: 'p1', quantity: 2, selectedChoiceIds: ids }]);

    // unit = 5000 + 8000 + 200 + 500
    expect(created()).toMatchObject({ subtotal: 27400, total: 27400 });
    const [item] = created().orderItems.create;
    expect(item).toMatchObject({ productId: 'p1', quantity: 2, unitPrice: 13700, lineTotal: 27400 });
  });

  it('records what was chosen on the order line, with the price of each choice', async () => {
    const ids = ['Ring › Silver › RD1', '6', 'X-ray certificate'].map(idOf);
    await place([{ productId: 'p1', quantity: 1, selectedChoiceIds: ids }]);
    const recorded = created().orderItems.create[0].options.create;
    expect(recorded).toEqual([
      { groupName: 'Style › Metal › Design', choiceLabel: 'Ring › Silver › RD1', priceDelta: 8000 },
      { groupName: 'Ring size', choiceLabel: '6', priceDelta: 0 },
      { groupName: 'Lab certificate', choiceLabel: 'X-ray certificate', priceDelta: 500 }
    ]);
  });

  it('a loose stone with no certificate costs the product price times the quantity', async () => {
    await place([{ productId: 'p1', quantity: 3, selectedChoiceIds: [idOf('Loose')] }]);
    expect(created()).toMatchObject({ subtotal: 15000, total: 15000 });
  });

  it('adds several lines together', async () => {
    tx.product.findMany = jest.fn(async () => [{ ...PRODUCT }, { ...PRODUCT, id: 'p2', name: 'Plain Item', price: 250.5 }]);
    await place([
      { productId: 'p1', quantity: 1, selectedChoiceIds: [idOf('Loose')] },
      { productId: 'p2', quantity: 3 }
    ]);
    expect(created().subtotal).toBe(5751.5); // 5000 + 3 x 250.50
  });
});

describe('createOrder refuses what the options do not allow', () => {
  const rejects = async (items, pattern) => {
    await expect(place(items)).rejects.toThrow(pattern);
    expect(tx.order.create).not.toHaveBeenCalled();
  };

  it('a product page that sends no options for a product that needs them', async () => {
    await rejects([{ productId: 'p1', quantity: 1 }], /'Style › Metal › Design' is required/);
  });

  it('a ring without its size', async () => {
    await rejects([{ productId: 'p1', quantity: 1, selectedChoiceIds: [idOf('Ring › Copper › RD2')] }], /'Ring size' is required/);
  });

  it('a size on something that is not a ring', async () => {
    await rejects([{ productId: 'p1', quantity: 1, selectedChoiceIds: [idOf('Pendant › Copper › PD2'), idOf('6')] }], /not available with your other selections/);
  });

  it('two settings at once, or a choice from another product', async () => {
    await rejects([{ productId: 'p1', quantity: 1, selectedChoiceIds: [idOf('Loose'), idOf('Pendant › Copper › PD2')] }], /Only one choice may be selected/);
    await rejects([{ productId: 'p1', quantity: 1, selectedChoiceIds: [idOf('Loose'), 'foreign-id'] }], /does not belong to product/);
  });

  it('keeps the existing product checks (stock, availability)', async () => {
    tx.product.findMany = jest.fn(async () => [{ ...PRODUCT, stockQuantity: 1 }]);
    await rejects([{ productId: 'p1', quantity: 2, selectedChoiceIds: [idOf('Loose')] }], /Insufficient stock/);
    tx.product.findMany = jest.fn(async () => [{ ...PRODUCT, status: 'draft' }]);
    await rejects([{ productId: 'p1', quantity: 1, selectedChoiceIds: [idOf('Loose')] }], /not currently available/);
  });
});
