jest.mock('../src/services/notification.service', () => ({
  sendOrderStatusEmail: jest.fn(async () => {}),
  notifyOrderStatus: jest.fn(async () => {}),
  sendOrderStatusMessage: jest.fn(async () => {}),
  codConfirmLink: jest.fn(),
  deliveryByText: jest.fn()
}));
jest.mock('../src/services/payu.service', () => ({
  createPaymentRequest: jest.fn((p) => ({ action: 'https://pay.example/_payment', params: p })),
  verifyResponseHash: jest.fn(() => true)
}));
jest.mock('../src/services/pincode.service', () => ({
  lookupPincode: jest.fn(async (pin) => (/^[1-9]\d{5}$/.test(String(pin)) && pin !== '999999' ? { status: 'valid', city: 'New Delhi', state: 'Delhi' } : { status: 'invalid' })),
  PIN_RE: /^[1-9]\d{5}$/
}));
jest.mock('../src/services/shiprocket.service', () => ({
  checkServiceability: jest.fn(async () => null),
  createShipmentOrder: jest.fn(),
  trackByAwb: jest.fn(),
  ShiprocketError: class ShiprocketError extends Error {}
}));

const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const notificationService = require('../src/services/notification.service');
const deliveryService = require('../src/services/delivery.service');

const token = (role = 'USER') => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const auth = (role) => ({ Authorization: `Bearer ${token(role)}` });

const settingsRow = (over = {}) => ({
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
  prepaidDiscountType: 'flat',
  prepaidDiscountValue: 50,
  prepaidDiscountMax: null,
  deliveryMinDays: 4,
  deliveryMaxDays: 6,
  unserviceablePincodes: '560001,560002',
  addOnMaxPrice: 299,
  ...over
});

beforeEach(() => {
  jest.clearAllMocks();
  deliveryService.clearCache();
  mockModels.StoreSettings.findUnique = jest.fn(async () => settingsRow());
});

// ------------------------------------------------------------------- settings
describe('checkout settings API', () => {
  it('the public settings carry the new options but not the list of blocked PIN codes', async () => {
    const res = await request(app).get('/api/v1/settings/checkout').expect(200);
    expect(res.body.data).toMatchObject({
      prepaidDiscountType: 'flat',
      prepaidDiscountValue: 50,
      codAdvanceCoversDelivery: false,
      codRequiresAccount: true,
      deliveryMinDays: 4,
      deliveryMaxDays: 6,
      addOnMaxPrice: 299
    });
    expect(res.body.data).not.toHaveProperty('unserviceablePincodes');
    expect(JSON.stringify(res.body)).not.toContain('560001');
  });

  it('the admin sees everything, including the blocked PIN codes, and only the admin', async () => {
    await request(app).get('/api/v1/settings/admin/checkout').expect(401);
    await request(app).get('/api/v1/settings/admin/checkout').set(auth('USER')).expect(403);
    const res = await request(app).get('/api/v1/settings/admin/checkout').set(auth('ADMIN')).expect(200);
    expect(res.body.data.unserviceablePincodes).toEqual(['560001', '560002']);
  });

  it('saving validates, and answers 400 with the reason', async () => {
    mockModels.StoreSettings.upsert = jest.fn(async ({ update }) => settingsRow(update));
    const bad = await request(app).put('/api/v1/settings/admin/checkout').set(auth('ADMIN')).send({ unserviceablePincodes: '123' }).expect(400);
    expect(bad.body.message).toMatch(/not valid 6-digit PIN codes/);
    const ok = await request(app).put('/api/v1/settings/admin/checkout').set(auth('ADMIN')).send({ prepaidDiscountType: 'flat', prepaidDiscountValue: 75 }).expect(200);
    expect(ok.body.data.prepaidDiscountValue).toBe(75);
    await request(app).put('/api/v1/settings/admin/checkout').send({}).expect(401);
  });
});

// ------------------------------------------------------------------- PIN check
describe('GET /settings/pincode/:pin', () => {
  it('a normal PIN is serviceable, with the city, state and the "Delivery by" window', async () => {
    const res = await request(app).get('/api/v1/settings/pincode/110001').expect(200);
    expect(res.body.data).toMatchObject({ status: 'valid', city: 'New Delhi', state: 'Delhi', serviceable: true, minDays: 4, maxDays: 6 });
    const from = new Date(res.body.data.deliveryFrom).getTime();
    const to = new Date(res.body.data.deliveryTo).getTime();
    expect(Math.round((to - from) / 86400000)).toBe(2);
  });

  it('a PIN the admin blocked is valid, but not serviceable', async () => {
    const res = await request(app).get('/api/v1/settings/pincode/560001').expect(200);
    expect(res.body.data).toMatchObject({ status: 'valid', serviceable: false, reason: 'blocked' });
  });

  it('a PIN that does not exist is not serviceable either', async () => {
    const res = await request(app).get('/api/v1/settings/pincode/999999').expect(200);
    expect(res.body.data).toEqual({ status: 'invalid', serviceable: false });
  });

  it('?cod=1 asks the courier about Cash on Delivery', async () => {
    const shiprocket = require('../src/services/shiprocket.service');
    await request(app).get('/api/v1/settings/pincode/110002?cod=1').expect(200);
    await request(app).get('/api/v1/settings/pincode/110003').expect(200);
    expect(shiprocket.checkServiceability.mock.calls.map((c) => c[1].cod)).toEqual([true, false]);
  });
});

// -------------------------------------------------------------------- add-ons
describe('GET /products/addons', () => {
  beforeEach(() => {
    mockModels.Product.findMany = jest.fn(async () => [
      { id: 'a1', name: 'Rudraksha Thread', slug: 'thread', price: '49.00', mrp: '99.00', images: [{ imageUrl: 'https://img/t.jpg' }] },
      { id: 'a2', name: 'Incense', slug: 'incense', price: '120', mrp: null, images: [] }
    ]);
  });

  it('offers cheap, simple, in-stock, visible products up to the admin limit', async () => {
    const res = await request(app).get('/api/v1/products/addons').expect(200);
    expect(res.body.data).toEqual([
      { id: 'a1', name: 'Rudraksha Thread', slug: 'thread', price: 49, mrp: 99, image: 'https://img/t.jpg' },
      { id: 'a2', name: 'Incense', slug: 'incense', price: 120, mrp: null, image: null }
    ]);
    const query = mockModels.Product.findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({
      status: 'active',
      price: { lte: 299 },
      stockQuantity: { gt: 0 },
      optionGroups: { none: { isRequired: true } }
    });
    expect(query.where.AND[0]).toMatchObject({ category: { isActive: true } }); // hidden categories stay hidden
    expect(query.orderBy[0]).toEqual({ price: 'asc' });
    expect(query.take).toBe(8);
  });

  it('leaves out what is already in the order', async () => {
    await request(app).get('/api/v1/products/addons?exclude=p1,p2').expect(200);
    expect(mockModels.Product.findMany.mock.calls[0][0].where.id).toEqual({ notIn: ['p1', 'p2'] });
  });

  it('is empty (and asks the database nothing) when the admin has not set a limit', async () => {
    mockModels.StoreSettings.findUnique = jest.fn(async () => settingsRow({ addOnMaxPrice: 0 }));
    const res = await request(app).get('/api/v1/products/addons').expect(200);
    expect(res.body.data).toEqual([]);
    expect(mockModels.Product.findMany).not.toHaveBeenCalled();
  });

  it('is not mistaken for a product called "addons"', async () => {
    mockModels.Product.findUnique = jest.fn();
    await request(app).get('/api/v1/products/addons').expect(200);
    expect(mockModels.Product.findUnique).not.toHaveBeenCalled();
  });
});

// -------------------------------------------------------------------- address
describe('address fields: house / street / landmark', () => {
  const body = { fullName: 'Asha Rao', phone: '9876543210', line1: 'Flat 4B', line2: 'MG Road, Karol Bagh', landmark: 'Near the metro', city: 'New Delhi', state: 'Delhi', pincode: '110005' };

  it('stores the street / area and the landmark separately', async () => {
    mockModels.Address.create = jest.fn(async ({ data }) => ({ uuid: 'a1', ...data }));
    const res = await request(app).post('/api/v1/addresses').set(auth('USER')).send(body).expect(201);
    expect(mockModels.Address.create.mock.calls[0][0].data).toMatchObject({ line1: 'Flat 4B', line2: 'MG Road, Karol Bagh', landmark: 'Near the metro' });
    expect(res.body.data.line2).toBe('MG Road, Karol Bagh');
  });

  it('older style addresses (everything in line1) still work', async () => {
    mockModels.Address.create = jest.fn(async ({ data }) => ({ uuid: 'a1', ...data }));
    const { line2, landmark, ...old } = body;
    await request(app).post('/api/v1/addresses').send(old).expect(201);
    expect(mockModels.Address.create.mock.calls[0][0].data).toMatchObject({ line2: null, landmark: null });
  });

  it('trims, caps and clears them on update', async () => {
    mockModels.Address.findUnique = jest.fn(async () => ({ uuid: 'a1', userId: 'USER-1' }));
    mockModels.Address.update = jest.fn(async ({ data }) => ({ uuid: 'a1', ...data }));
    await request(app).put('/api/v1/addresses/a1').set(auth('USER')).send({ line2: `  ${'x'.repeat(300)}  `, landmark: '' }).expect(200);
    const data = mockModels.Address.update.mock.calls[0][0].data;
    expect(data.line2).toHaveLength(255);
    expect(data.landmark).toBeNull();
    // not mentioned = left alone
    mockModels.Address.update.mockClear();
    await request(app).put('/api/v1/addresses/a1').set(auth('USER')).send({ city: 'Delhi' }).expect(200);
    expect(mockModels.Address.update.mock.calls[0][0].data.line2).toBeUndefined();
  });
});

// -------------------------------------------------- one-click COD confirmation
describe('COD confirmation links', () => {
  const TOKEN = 'a'.repeat(48);
  let order;
  beforeEach(() => {
    order = {
      id: 'o1',
      orderNumber: 'AST-2026-00008',
      status: 'pending',
      paymentMethod: 'cod',
      total: '2129.00',
      advanceAmount: '0.00',
      codConfirmToken: TOKEN,
      codConfirmedAt: null,
      estimatedDeliveryFrom: new Date('2026-10-22T00:00:00Z'),
      estimatedDeliveryTo: new Date('2026-10-24T00:00:00Z'),
      address: { fullName: 'Asha Rao', city: 'New Delhi', state: 'Delhi', pincode: '110001' },
      orderItems: [{ productName: '5 Mukhi', quantity: 2, lineTotal: '2000.00' }]
    };
    mockModels.Order.findFirst = jest.fn(async ({ where }) => (where.codConfirmToken === TOKEN ? { ...order } : null));
    mockModels.Order.updateMany = jest.fn(async () => {
      order.codConfirmedAt = new Date();
      return { count: 1 };
    });
    mockModels.OrderTracking.create = jest.fn(async () => ({}));
  });

  it('shows the customer what they are confirming, and nothing private', async () => {
    const res = await request(app).get(`/api/v1/orders/confirm/${TOKEN}`).expect(200);
    expect(res.body.data).toMatchObject({
      orderNumber: 'AST-2026-00008',
      confirmed: false,
      cancelled: false,
      total: 2129,
      payOnDelivery: 2129,
      customerName: 'Asha',
      deliverTo: 'New Delhi, Delhi - 110001',
      items: [{ name: '5 Mukhi', quantity: 2, lineTotal: 2000 }]
    });
    expect(JSON.stringify(res.body)).not.toContain(TOKEN);
    expect(res.body.data).not.toHaveProperty('phone');
  });

  it('one click confirms the order, records it, and tells the customer', async () => {
    const res = await request(app).post(`/api/v1/orders/confirm/${TOKEN}`).expect(200);
    expect(res.body.data.confirmed).toBe(true);
    expect(mockModels.Order.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: 'o1', codConfirmedAt: null } });
    expect(mockModels.OrderTracking.create.mock.calls[0][0].data.statusLabel).toBe('COD Order Confirmed by Customer');
    expect(notificationService.notifyOrderStatus).toHaveBeenCalledWith('o1', 'COD Order Confirmed by Customer');
  });

  it('opening the link again is harmless: it stays confirmed and nothing is recorded twice', async () => {
    order.codConfirmedAt = new Date();
    const res = await request(app).post(`/api/v1/orders/confirm/${TOKEN}`).expect(200);
    expect(res.body.data.confirmed).toBe(true);
    expect(mockModels.Order.updateMany).not.toHaveBeenCalled();
    expect(mockModels.OrderTracking.create).not.toHaveBeenCalled();
  });

  it('two quick clicks record the confirmation once', async () => {
    mockModels.Order.updateMany = jest.fn(async () => ({ count: 0 })); // the other click won
    await request(app).post(`/api/v1/orders/confirm/${TOKEN}`).expect(200);
    expect(mockModels.OrderTracking.create).not.toHaveBeenCalled();
  });

  it('refuses a cancelled or delivered order', async () => {
    order.status = 'cancelled';
    const cancelled = await request(app).post(`/api/v1/orders/confirm/${TOKEN}`).expect(409);
    expect(cancelled.body.message).toMatch(/cancelled/);
    expect((await request(app).get(`/api/v1/orders/confirm/${TOKEN}`).expect(200)).body.data.cancelled).toBe(true);
    order.status = 'delivered';
    await request(app).post(`/api/v1/orders/confirm/${TOKEN}`).expect(409);
  });

  it('answers 404 to a wrong, malformed or online-order token without searching with it', async () => {
    await request(app).get(`/api/v1/orders/confirm/${'b'.repeat(48)}`).expect(404);
    await request(app).get('/api/v1/orders/confirm/short').expect(404);
    await request(app).post('/api/v1/orders/confirm/%27%20OR%201%3D1').expect(404);
    expect(mockModels.Order.findFirst).not.toHaveBeenCalledWith(expect.objectContaining({ where: { codConfirmToken: "' OR 1=1" } }));
    order.paymentMethod = 'payu';
    await request(app).get(`/api/v1/orders/confirm/${TOKEN}`).expect(404);
  });

  it('a COD order that paid its advance shows the balance still due on delivery', async () => {
    order.total = '2129.00';
    order.advanceAmount = '99.00';
    const res = await request(app).get(`/api/v1/orders/confirm/${TOKEN}`).expect(200);
    expect(res.body.data).toMatchObject({ advanceAmount: 99, payOnDelivery: 2030 });
  });
});

// ------------------------------------- the token never reaches the buyer's browser
describe('the confirmation token stays secret', () => {
  const placeCodOrder = async () => {
    const tx = {
      product: { findMany: jest.fn(async () => [{ id: 'p1', name: 'X', price: 1000, status: 'active', stockQuantity: 9, categoryId: 'c', category: { isActive: true }, subcategory: null }]), update: jest.fn(async () => ({})) },
      productOptionGroup: { findMany: jest.fn(async () => []) },
      user: { findUnique: jest.fn(async () => null) },
      order: { count: jest.fn(async () => 1), create: jest.fn(async ({ data }) => ({ id: 'o1', ...data })) }
    };
    mockModels.prisma.$transaction = jest.fn(async (fn) => fn(tx));
    mockModels.OrderTracking.create = jest.fn(async () => ({}));
    mockModels.Address.findUnique = jest.fn(async () => ({ uuid: 'a1', userId: 'USER-1', pincode: '110001' }));
    const res = await request(app)
      .post('/api/v1/orders')
      .set(auth('USER'))
      .send({ addressId: 'a1', paymentMethod: 'cod', items: [{ productId: 'p1', quantity: 1 }] });
    return { res, stored: tx.order.create.mock.calls[0][0].data };
  };

  it('is stored on the order but not in the response the customer receives', async () => {
    const { res, stored } = await placeCodOrder();
    expect(res.status).toBe(201);
    expect(stored.codConfirmToken).toMatch(/^[0-9a-f]{48}$/);
    expect(JSON.stringify(res.body)).not.toContain(stored.codConfirmToken);
    expect(res.body.data.codConfirmed).toBe(false);
  });

  it('is not in "My orders" either', async () => {
    mockModels.Order.findMany = jest.fn(async () => [
      { id: 'o1', status: 'pending', codConfirmToken: 'secret-token', codConfirmedAt: null, shiprocketOrderId: null, awbCode: null, orderItems: [], address: {} }
    ]);
    const res = await request(app).get('/api/v1/orders/my-orders').set(auth('USER')).expect(200);
    expect(JSON.stringify(res.body)).not.toContain('secret-token');
    expect(res.body.data[0].codConfirmed).toBe(false);
  });

  it('the public tracking page shows the delivery window and COD state, not the token', async () => {
    mockModels.Order.findUnique = jest.fn(async () => ({
      orderNumber: 'AST-1',
      status: 'pending',
      paymentMethod: 'cod',
      total: '2129',
      advanceAmount: '0',
      prepaidDiscount: '0',
      codConfirmToken: 'secret-token',
      codConfirmedAt: null,
      estimatedDeliveryFrom: new Date('2026-10-22T00:00:00Z'),
      estimatedDeliveryTo: new Date('2026-10-24T00:00:00Z')
    }));
    mockModels.OrderTracking.findMany = jest.fn(async () => []);
    const res = await request(app).get('/api/v1/orders/o1/tracking').expect(200);
    expect(res.body.data).toMatchObject({ paymentMethod: 'cod', codConfirmed: false, total: 2129 });
    expect(res.body.data.estimatedDeliveryFrom).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toContain('secret-token');
  });
});
