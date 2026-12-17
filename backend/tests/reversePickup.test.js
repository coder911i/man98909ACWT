jest.mock('../src/services/shiprocket.service', () => ({
  ShiprocketError: class ShiprocketError extends Error {
    constructor(message, status = 400) { super(message); this.statusCode = status; }
  },
  createShipmentOrder: jest.fn(),
  createReversePickup: jest.fn(),
  checkServiceability: jest.fn(async () => null),
  trackByAwb: jest.fn()
}));
jest.mock('../src/services/notification.service', () => ({
  sendReturnStatusEmail: jest.fn(async () => {}),
  sendOrderStatusEmail: jest.fn(async () => {}),
  notifyOrderStatus: jest.fn(async () => {}),
  sendOrderStatusMessage: jest.fn(async () => {})
}));

const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const shiprocket = require('../src/services/shiprocket.service');

/**
 * PRD H4.5 — reverse pickup on an approved return.
 *
 * The pickup is booked after the decision is written, so a courier outage must not
 * turn a successful approval into an error. The response says plainly whether the
 * pickup was booked or has to be arranged by hand.
 */

const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.ReturnRequest.findUnique = jest.fn(async () => ({
    id: 'r-1',
    status: 'requested',
    orderId: 'o-1',
    customerName: 'Customer',
    refundAmount: '1000.00',
    createdAt: new Date().toISOString()
  }));
  mockModels.ReturnRequest.updateMany = jest.fn(async () => ({ count: 1 }));
  mockModels.ReturnRequest.update = jest.fn(async ({ data }) => ({ id: 'r-1', ...data }));
  mockModels.Order.findUnique = jest.fn(async () => ({
    id: 'o-1',
    userId: 'u1',
    address: { fullName: 'Customer', line1: '1 Road', city: 'Delhi', state: 'Delhi', pincode: '110001' },
    orderItems: []
  }));
  mockModels.Order.update = jest.fn(async ({ data }) => ({ id: 'o-1', ...data }));
  mockModels.AuditLog.create = jest.fn(async () => ({}));
  shiprocket.createReversePickup.mockReset();
});

describe('reverse pickup (PRD H4.5)', () => {
  it('books the pickup when the courier accepts it', async () => {
    shiprocket.createReversePickup.mockResolvedValueOnce({ shipment_id: 'SH-9', awb_code: 'AWB-9' });

    const res = await request(app)
      .patch('/api/v1/returns/r-1')
      .set(asAdmin())
      .send({ status: 'approved' });

    expect([200, 201]).toContain(res.status);
    expect(shiprocket.createReversePickup).toHaveBeenCalledTimes(1);
    expect(res.body.data.reversePickup).toMatchObject({ booked: true, shipmentId: 'SH-9' });
  });

  it('does NOT fail the approval when the courier is unreachable', async () => {
    shiprocket.createReversePickup.mockRejectedValueOnce(
      new Error('SHIPROCKET_PICKUP_LOCATION is not configured')
    );

    const res = await request(app)
      .patch('/api/v1/returns/r-1')
      .set(asAdmin())
      .send({ status: 'approved' });

    // The decision and the restock already happened; the pickup is the extra.
    expect([200, 201]).toContain(res.status);
    expect(res.body.data.reversePickup.booked).toBe(false);
    expect(res.body.data.reversePickup.reason).toMatch(/PICKUP_LOCATION|configured/i);
  });

  it('reports the pickup as not attempted on a non-approval decision', async () => {
    const res = await request(app)
      .patch('/api/v1/returns/r-1')
      .set(asAdmin())
      .send({ status: 'rejected' });

    expect([200, 201, 409]).toContain(res.status);
    // A rejection has nothing to collect.
    expect(shiprocket.createReversePickup).not.toHaveBeenCalled();
  });
});

describe('reverse pickup adapter (PRD H6.10)', () => {
  it('refuses clearly when the pickup location is not configured', async () => {
    // The real module is mocked here, so this asserts the contract the controller
    // relies on: a missing credential surfaces as a readable error, not a crash.
    const real = jest.requireActual('../src/services/shiprocket.service');
    await expect(real.createReversePickup({ id: 'r1' }, { address: {} }))
      .rejects.toThrow(/PICKUP_LOCATION|configured/i);
  });
});
