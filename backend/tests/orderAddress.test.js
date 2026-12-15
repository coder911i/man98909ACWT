jest.mock('../src/services/notification.service', () => ({ sendOrderStatusEmail: jest.fn(async () => {}), notifyOrderStatus: jest.fn(async () => {}) }));
jest.mock('../src/services/pincode.service', () => ({
  lookupPincode: jest.fn(async (pin) => (pin === '999999' ? { status: 'invalid' } : { status: 'valid', city: 'New Delhi', state: 'Delhi' })),
  PIN_RE: /^[1-9]\d{5}$/
}));
jest.mock('../src/services/shiprocket.service', () => ({ checkServiceability: jest.fn(async () => null), createShipmentOrder: jest.fn(), trackByAwb: jest.fn() }));

const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');
const { signAccessToken } = require('../src/utils/jwt');
const deliveryService = require('../src/services/delivery.service');

const user = { id: 'u1', email: 'a@b.com', name: 'A', phone: null, phoneVerified: true, role: 'USER' };
const token = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};

const order = (over = {}) => ({ id: 'o1', userId: 'u1', status: 'paid', paymentMethod: 'payu', shiprocketOrderId: null, awbCode: null, orderItems: [], address: {}, ...over });
const body = { fullName: 'Asha Rao', phone: '9876543210', line1: 'Flat 4B', line2: 'MG Road, Karol Bagh', landmark: 'Near the metro', city: 'New Delhi', state: 'Delhi', pincode: '110005' };

let created;
beforeEach(() => {
  jest.clearAllMocks();
  deliveryService.clearCache();
  created = null;
  mockModels.StoreSettings.findUnique = jest.fn(async () => ({ shippingFee: 0, codFee: 0, codEnabled: true, unserviceablePincodes: '560001' }));
  mockModels.Order.findFirst = jest.fn(async () => order());
  mockModels.Order.findUnique = jest.fn(async () => order());
  mockModels.Order.updateMany = jest.fn(async () => ({ count: 1 }));
  mockModels.OrderTracking.create = jest.fn(async () => ({}));
  mockModels.Address.create = jest.fn(async ({ data }) => (created = { uuid: 'new-a', ...data }));
  mockModels.Address.delete = jest.fn(async () => ({}));
});

const change = (over = {}) => request(app).put('/api/v1/orders/o1/address').set('Authorization', `Bearer ${token()}`).send({ ...body, ...over });

describe('PUT /orders/:id/address - edit the delivery address before dispatch', () => {
  it('saves the house, street / area and landmark as separate parts on a new address row', async () => {
    await change().expect(200);
    expect(created).toMatchObject({ userId: 'u1', isDefault: false, line1: 'Flat 4B', line2: 'MG Road, Karol Bagh', landmark: 'Near the metro', pincode: '110005' });
    expect(mockModels.Order.updateMany.mock.calls[0][0]).toMatchObject({ data: { addressId: 'new-a' } });
  });

  it('street / area and landmark are optional', async () => {
    await change({ line2: undefined, landmark: '' }).expect(200);
    expect(created).toMatchObject({ line2: null, landmark: null });
  });

  it('still needs a house number, city, state, PIN, name and phone', async () => {
    for (const field of ['fullName', 'phone', 'line1', 'city', 'state', 'pincode']) {
      const res = await change({ [field]: '' });
      expect([field, res.status]).toEqual([field, 400]);
    }
    expect(mockModels.Address.create).not.toHaveBeenCalled();
  });

  it('refuses a PIN that does not exist', async () => {
    const res = await change({ pincode: '999999' }).expect(400);
    expect(res.body.message).toMatch(/does not look right/);
  });

  it('refuses a PIN we do not deliver to, so an address change cannot get around the PIN block', async () => {
    const res = await change({ pincode: '560001' }).expect(400);
    expect(res.body.message).toMatch(/cannot deliver to PIN code 560001/);
    expect(mockModels.Address.create).not.toHaveBeenCalled();
    expect(mockModels.Order.updateMany).not.toHaveBeenCalled();
  });

  it('is not allowed once the order has been dispatched', async () => {
    mockModels.Order.findFirst = jest.fn(async () => order({ shiprocketOrderId: 'sr1', status: 'packed' }));
    await change().expect(409);
    expect(mockModels.Address.create).not.toHaveBeenCalled();
  });

  it('undoes the new address if the order was dispatched at that very moment', async () => {
    mockModels.Order.updateMany = jest.fn(async () => ({ count: 0 }));
    await change().expect(409);
    expect(mockModels.Address.delete).toHaveBeenCalledWith({ where: { uuid: 'new-a' } });
  });

  it('only the owner can change it, and the customer never sees the confirmation token', async () => {
    await request(app).put('/api/v1/orders/o1/address').send(body).expect(401);
    mockModels.Order.findFirst = jest.fn(async () => null);
    await change().expect(404);

    mockModels.Order.findFirst = jest.fn(async () => order());
    mockModels.Order.findUnique = jest.fn(async () => order({ codConfirmToken: 'secret-token' }));
    const res = await change().expect(200);
    expect(JSON.stringify(res.body)).not.toContain('secret-token');
  });
});
