jest.mock('../src/services/notification.service', () => ({
  sendOrderStatusEmail: jest.fn(async () => {}),
  notifyOrderStatus: jest.fn(async () => {})
}));
jest.mock('../src/services/payu.service', () => ({
  createPaymentRequest: jest.fn((p) => ({ action: 'https://pay.example/_payment', params: p })),
  verifyResponseHash: jest.fn(() => true)
}));
jest.mock('../src/services/coupon.service', () => ({
  resolveCouponDiscount: jest.fn(async () => ({ coupon: { id: 'c1', code: 'SAVE' }, discountAmount: 200 })),
  consumeCoupon: jest.fn(async () => {})
}));
jest.mock('../src/services/shiprocket.service', () => ({
  checkServiceability: jest.fn(async () => null),
  createShipmentOrder: jest.fn(),
  trackByAwb: jest.fn(),
  ShiprocketError: class ShiprocketError extends Error {}
}));

const mockModels = require('./helpers/mockModels');
const orderService = require('../src/services/order.service');
const shiprocketService = require('../src/services/shiprocket.service');
const deliveryService = require('../src/services/delivery.service');
const {
  computeCharges,
  computePrepaidDiscount,
  computeAdvance,
  parsePincodeList,
  isPincodeBlocked,
  deliveryWindow,
  saveCheckoutSettings
} = require('../src/services/settings.service');

const base = {
  shippingFee: 99,
  freeShippingAbove: 1000,
  codFee: 30,
  codEnabled: true,
  codAdvanceEnabled: false,
  codAdvanceAbove: 1500,
  codAdvanceAmount: 49,
  codAdvanceHighAbove: null,
  codAdvanceHighAmount: 99,
  codAdvanceCoversDelivery: false,
  codRequiresAccount: true,
  prepaidDiscountType: 'none',
  prepaidDiscountValue: 0,
  prepaidDiscountMax: null,
  deliveryMinDays: 4,
  deliveryMaxDays: 6,
  unserviceablePincodes: [],
  addOnMaxPrice: 0
};

// -------------------------------------------------------------------- the maths
describe('prepaid discount', () => {
  const s = (over) => ({ ...base, ...over });

  it('is nothing unless the admin switches it on', () => {
    expect(computePrepaidDiscount(base, 2000, 'payu')).toBe(0);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'flat', prepaidDiscountValue: 0 }), 2000, 'payu')).toBe(0);
  });

  it('a flat amount, or a percentage with an optional cap', () => {
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'flat', prepaidDiscountValue: 50 }), 2000, 'payu')).toBe(50);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'percent', prepaidDiscountValue: 5 }), 2000, 'payu')).toBe(100);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'percent', prepaidDiscountValue: 5, prepaidDiscountMax: 75 }), 2000, 'payu')).toBe(75);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'percent', prepaidDiscountValue: 3 }), 999.99, 'payu')).toBe(30);
  });

  it('is only for paying online, never for cash on delivery', () => {
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'flat', prepaidDiscountValue: 50 }), 2000, 'cod')).toBe(0);
  });

  it('can never take more than the goods cost', () => {
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'flat', prepaidDiscountValue: 500 }), 300, 'payu')).toBe(300);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: 'flat', prepaidDiscountValue: 50 }), 0, 'payu')).toBe(0);
  });
});

describe('COD advance (partial COD)', () => {
  const s = (over) => ({ ...base, ...over });

  it('no advance by default', () => {
    expect(computeAdvance(base, 5000, 'cod', 99)).toBe(0);
    expect(computeAdvance(base, 5000, 'payu', 99)).toBe(0);
  });

  it('"covers delivery": every COD order pays its delivery charge up front', () => {
    const covers = s({ codAdvanceCoversDelivery: true });
    expect(computeAdvance(covers, 600, 'cod', 99)).toBe(99);
    expect(computeAdvance(covers, 600, 'cod', 0)).toBe(0); // free delivery: nothing to collect
    expect(computeAdvance(covers, 600, 'payu', 99)).toBe(0); // online orders pay everything anyway
  });

  it('high-risk tiers still work, and the larger of the two applies', () => {
    const both = s({ codAdvanceCoversDelivery: true, codAdvanceEnabled: true, codAdvanceAbove: 1500, codAdvanceAmount: 49, codAdvanceHighAbove: 5000, codAdvanceHighAmount: 199 });
    expect(computeAdvance(both, 1000, 'cod', 99)).toBe(99); // below the threshold: delivery charge only
    expect(computeAdvance(both, 2000, 'cod', 99)).toBe(99); // 49 tier < 99 delivery
    expect(computeAdvance(both, 2000, 'cod', 20)).toBe(49); // 49 tier > 20 delivery
    expect(computeAdvance(both, 6000, 'cod', 99)).toBe(199); // high tier
  });

  it('never swallows the whole order: some balance always stays for delivery', () => {
    expect(computeAdvance(s({ codAdvanceCoversDelivery: true }), 99, 'cod', 99)).toBe(0);
    expect(computeAdvance(s({ codAdvanceCoversDelivery: true }), 100, 'cod', 99)).toBe(99);
  });
});

describe('delivery charges (unchanged rule)', () => {
  it('free above the threshold, judged before discounts', () => {
    // shippingSource says WHERE the number came from (PRD H6.10); the number itself
    // is unchanged.
    expect(computeCharges(base, 999, 'payu')).toEqual({
      shippingFee: 99, codFee: 0, shippingSource: 'flat'
    });
    expect(computeCharges(base, 1000, 'cod')).toEqual({
      shippingFee: 0, codFee: 30, shippingSource: 'free-threshold'
    });
  });
});

describe('PIN code blocklist and delivery window', () => {
  it('reads a pasted list in any format, valid PINs only, no repeats', () => {
    expect(parsePincodeList('110001, 560001;400001\n110001  700001')).toEqual(['110001', '560001', '400001', '700001']);
    expect(parsePincodeList('12345, 0123456, abc, 999999')).toEqual(['999999']);
    expect(parsePincodeList(undefined)).toEqual([]);
  });

  it('blocks exactly the listed PINs', () => {
    const settings = { ...base, unserviceablePincodes: ['560001'] };
    expect(isPincodeBlocked(settings, '560001')).toBe(true);
    expect(isPincodeBlocked(settings, ' 560001 ')).toBe(true);
    expect(isPincodeBlocked(settings, '560002')).toBe(false);
  });

  it('"Delivery by" is N to M calendar days from the order', () => {
    const from = new Date('2026-10-01T10:00:00Z');
    const w = deliveryWindow(base, from);
    expect(w.from.toISOString()).toBe('2026-10-05T10:00:00.000Z');
    expect(w.to.toISOString()).toBe('2026-10-07T10:00:00.000Z');
    expect(deliveryWindow(base, from, { min: 2, max: 1 }).maxDays).toBe(2); // never ends before it starts
  });
});

describe('saving the settings', () => {
  beforeEach(() => {
    mockModels.StoreSettings.findUnique = jest.fn(async () => null);
    mockModels.StoreSettings.upsert = jest.fn(async ({ update }) => ({ shippingFee: 0, codFee: 0, ...update }));
  });
  const save = (input) => saveCheckoutSettings(input);
  const rejects = (input, pattern) => expect(save(input)).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(pattern) });

  it('stores the new options, tidied', async () => {
    await save({
      prepaidDiscountType: 'percent',
      prepaidDiscountValue: '5',
      prepaidDiscountMax: '150',
      codAdvanceCoversDelivery: 'true',
      codRequiresAccount: false,
      deliveryMinDays: 3,
      deliveryMaxDays: 5,
      unserviceablePincodes: '560001, 560002\n560001',
      addOnMaxPrice: 299
    });
    expect(mockModels.StoreSettings.upsert.mock.calls[0][0].update).toEqual({
      prepaidDiscountType: 'percent',
      prepaidDiscountValue: 5,
      prepaidDiscountMax: 150,
      codAdvanceCoversDelivery: true,
      codRequiresAccount: false,
      deliveryMinDays: 3,
      deliveryMaxDays: 5,
      unserviceablePincodes: '560001,560002',
      addOnMaxPrice: 299
    });
  });

  it('clears the cap and the blocklist when emptied', async () => {
    await save({ prepaidDiscountMax: '', unserviceablePincodes: '' });
    expect(mockModels.StoreSettings.upsert.mock.calls[0][0].update).toEqual({ prepaidDiscountMax: null, unserviceablePincodes: null });
  });

  it('rejects nonsense', async () => {
    await rejects({ prepaidDiscountType: 'bogus' }, /must be one of/);
    await rejects({ prepaidDiscountType: 'percent', prepaidDiscountValue: 150 }, /more than 100/);
    await rejects({ prepaidDiscountValue: -5 }, /between 0 and 100000/);
    await rejects({ deliveryMinDays: 8, deliveryMaxDays: 3 }, /cannot be earlier/);
    await rejects({ deliveryMinDays: 2.5 }, /whole number/);
    await rejects({ unserviceablePincodes: '560001, 12345, abcdef' }, /not valid 6-digit PIN codes: 12345, abcdef/);
    await rejects({ addOnMaxPrice: 'lots' }, /Add-on price limit/);
  });

  it('judges a percentage on the stored type when only the value changes', async () => {
    mockModels.StoreSettings.findUnique = jest.fn(async () => ({ prepaidDiscountType: 'percent', prepaidDiscountValue: 5 }));
    await rejects({ prepaidDiscountValue: 120 }, /more than 100/);
    mockModels.StoreSettings.findUnique = jest.fn(async () => ({ prepaidDiscountType: 'flat', prepaidDiscountValue: 5 }));
    await expect(save({ prepaidDiscountValue: 120 })).resolves.toBeDefined(); // 120 rupees flat is fine
  });
});

// ------------------------------------------------------------ the order itself
const PRODUCT = { id: 'p1', name: 'Rudraksha', price: 1000, status: 'active', stockQuantity: 50, categoryId: 'c1', category: { isActive: true }, subcategory: null };

let tx;
// The settings the store has saved (what the database row would hold).
const setSettings = (over = {}) => {
  const row = { ...base, ...over, unserviceablePincodes: Array.isArray(over.unserviceablePincodes) ? over.unserviceablePincodes.join(',') : null };
  mockModels.StoreSettings.findUnique = jest.fn(async () => row);
};
const address = (over = {}) => ({ uuid: 'a1', userId: 'u1', pincode: '110001', ...over });

beforeEach(() => {
  jest.clearAllMocks();
  deliveryService.clearCache();
  shiprocketService.checkServiceability.mockResolvedValue(null);
  tx = {
    product: { findMany: jest.fn(async () => [{ ...PRODUCT }]), update: jest.fn(async () => ({})) },
    productOptionGroup: { findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ id: 'u1', phoneVerified: false, role: 'USER' })) },
    order: { count: jest.fn(async () => 7), create: jest.fn(async ({ data }) => ({ id: 'o1', orderNumber: data.orderNumber, ...data })) }
  };
  mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));
  mockModels.OrderTracking.create = jest.fn(async () => ({}));
  mockModels.Address.findUnique = jest.fn(async () => address());
  mockModels.User.findUnique = jest.fn(async () => ({ id: 'u1', name: 'Asha Rao', email: 'a@b.c', phone: '9876543210' }));
  setSettings({ shippingFee: 99, freeShippingAbove: 5000, codFee: 30 });
});

const place = (userId, extra = {}, qty = 2) =>
  orderService.createOrder(userId, { items: [{ productId: 'p1', quantity: qty }], addressId: 'a1', paymentMethod: 'payu', ...extra });
const created = () => tx.order.create.mock.calls[0][0].data;

describe('createOrder - prepaid discount', () => {
  it('takes the cash discount off an online order, and asks PayU for the discounted amount', async () => {
    setSettings({ shippingFee: 99, freeShippingAbove: 5000, codFee: 30, prepaidDiscountType: 'flat', prepaidDiscountValue: 50 });
    const order = await place('u1'); // 2 x 1000 + 99 shipping
    expect(created()).toMatchObject({ subtotal: 2000, shippingFee: 99, prepaidDiscount: 50, total: 2049, paymentMethod: 'payu' });
    expect(order.payuPayment.params.amount).toBe(2049);
  });

  it('works on guest orders too (online payment needs no account)', async () => {
    setSettings({ shippingFee: 99, freeShippingAbove: 5000, prepaidDiscountType: 'percent', prepaidDiscountValue: 5, prepaidDiscountMax: 60 });
    mockModels.Address.findUnique = jest.fn(async () => address({ userId: null }));
    await place(null, { guestName: 'G', guestEmail: 'g@x.y', guestPhone: '9876543210' });
    expect(created()).toMatchObject({ prepaidDiscount: 60, total: 2039, userId: null });
  });

  it('is worked out after a coupon, on what is left', async () => {
    setSettings({ shippingFee: 0, freeShippingAbove: 100, prepaidDiscountType: 'percent', prepaidDiscountValue: 5 });
    await place('u1', { couponCode: 'SAVE' }); // 2000 - 200 coupon = 1800; 5% = 90
    expect(created()).toMatchObject({ subtotal: 2000, discountAmount: 200, prepaidDiscount: 90, total: 1710 });
  });

  it('is not given to a COD order', async () => {
    setSettings({ shippingFee: 99, freeShippingAbove: 5000, codFee: 30, prepaidDiscountType: 'flat', prepaidDiscountValue: 50 });
    await place('u1', { paymentMethod: 'cod' });
    expect(created()).toMatchObject({ prepaidDiscount: 0, codFee: 30, total: 2129 });
  });
});

describe('createOrder - partial COD', () => {
  it('collects the delivery charge online and the rest in cash', async () => {
    setSettings({ shippingFee: 99, freeShippingAbove: 5000, codFee: 30, codAdvanceCoversDelivery: true });
    const order = await place('u1', { paymentMethod: 'cod' });
    expect(created()).toMatchObject({ total: 2129, advanceAmount: 99 });
    expect(order.payuPayment.params.amount).toBe(99); // PayU is asked for the advance only
  });

  it('plain COD (no advance) goes straight through without PayU', async () => {
    const order = await place('u1', { paymentMethod: 'cod' });
    expect(created().advanceAmount).toBe(0);
    expect(order.payuPayment).toBeUndefined();
  });
});

describe('createOrder - COD needs an account', () => {
  it('a guest is told to log in, or pay online', async () => {
    mockModels.Address.findUnique = jest.fn(async () => address({ userId: null }));
    await expect(place(null, { paymentMethod: 'cod', guestName: 'G', guestEmail: 'g@x.y', guestPhone: '9876543210' })).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringMatching(/log in or create an account to use Cash on Delivery/)
    });
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('the admin can allow guest COD', async () => {
    setSettings({ shippingFee: 99, freeShippingAbove: 5000, codRequiresAccount: false });
    mockModels.Address.findUnique = jest.fn(async () => address({ userId: null }));
    await expect(place(null, { paymentMethod: 'cod' })).resolves.toBeDefined();
  });

  it('a logged-in customer needs no OTP while it is switched off', async () => {
    // phoneVerified is false in the fixture
    await expect(place('u1', { paymentMethod: 'cod' })).resolves.toBeDefined();
  });
});

describe('createOrder - confirmation token', () => {
  it('a COD order gets a long random one-click confirmation token, an online order none', async () => {
    await place('u1', { paymentMethod: 'cod' });
    expect(created().codConfirmToken).toMatch(/^[0-9a-f]{48}$/);

    tx.order.create.mockClear();
    await place('u1');
    expect(created().codConfirmToken).toBeNull();
  });

  it('every COD order gets its own', async () => {
    await place('u1', { paymentMethod: 'cod' });
    const first = created().codConfirmToken;
    tx.order.create.mockClear();
    await place('u1', { paymentMethod: 'cod' });
    expect(created().codConfirmToken).not.toBe(first);
  });
});

describe('createOrder - where we deliver', () => {
  it('refuses a PIN code the admin has blocked, before anything is created or stock touched', async () => {
    setSettings({ shippingFee: 99, freeShippingAbove: 5000, unserviceablePincodes: ['110001'] });
    await expect(place('u1')).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/cannot deliver to PIN code 110001/) });
    expect(mockModels.prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.product.update).not.toHaveBeenCalled();
  });

  it('refuses a PIN the courier does not serve, but never blocks on a courier outage', async () => {
    shiprocketService.checkServiceability.mockResolvedValue({ serviceable: false, minDays: null, maxDays: null });
    await expect(place('u1')).rejects.toMatchObject({ message: expect.stringMatching(/cannot deliver/) });

    deliveryService.clearCache();
    shiprocketService.checkServiceability.mockRejectedValue(new Error('Shiprocket is down'));
    await expect(place('u1')).resolves.toBeDefined();
  });

  it('refuses an address that does not exist or belongs to someone else', async () => {
    mockModels.Address.findUnique = jest.fn(async () => null);
    await expect(place('u1')).rejects.toMatchObject({ statusCode: 404 });

    mockModels.Address.findUnique = jest.fn(async () => address({ userId: 'someone-else' }));
    await expect(place('u1')).rejects.toMatchObject({ statusCode: 403 });
    await expect(place(null, { guestName: 'G', guestEmail: 'g@x.y', guestPhone: '9876543210' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('a logged-in customer may use an address created as a guest (no owner)', async () => {
    mockModels.Address.findUnique = jest.fn(async () => address({ userId: null }));
    await expect(place('u1')).resolves.toBeDefined();
  });
});

describe('createOrder - promised delivery window', () => {
  const days = (a, b) => Math.round((b - a) / 86400000);

  it('uses the admin settings by default: "Delivery by 4-6 days from now"', async () => {
    const before = Date.now();
    await place('u1');
    const { estimatedDeliveryFrom: from, estimatedDeliveryTo: to } = created();
    expect(days(before, from.getTime())).toBe(4);
    expect(days(before, to.getTime())).toBe(6);
  });

  it('uses the courier\'s own estimate when Shiprocket answers', async () => {
    shiprocketService.checkServiceability.mockResolvedValue({ serviceable: true, minDays: 2, maxDays: 3 });
    const before = Date.now();
    await place('u1');
    const { estimatedDeliveryFrom: from, estimatedDeliveryTo: to } = created();
    expect(days(before, from.getTime())).toBe(2);
    expect(days(before, to.getTime())).toBe(3);
  });
});

describe('createOrder - totals stay consistent', () => {
  it('total = subtotal + shipping + COD fee - coupon - prepaid discount, to the paisa', async () => {
    setSettings({ shippingFee: 49.5, freeShippingAbove: 99999, prepaidDiscountType: 'percent', prepaidDiscountValue: 3 });
    tx.product.findMany = jest.fn(async () => [{ ...PRODUCT, price: 333.33 }]);
    await place('u1', {}, 3); // 999.99 + 49.50 - 3% of 999.99 (30.00)
    expect(created()).toMatchObject({ subtotal: 999.99, prepaidDiscount: 30, total: 1019.49 });
  });

  it('refuses an order that would total nothing', async () => {
    setSettings({ shippingFee: 0, freeShippingAbove: 1, prepaidDiscountType: 'flat', prepaidDiscountValue: 5000 });
    await expect(place('u1')).rejects.toMatchObject({ message: expect.stringMatching(/greater than zero/) });
  });
});
