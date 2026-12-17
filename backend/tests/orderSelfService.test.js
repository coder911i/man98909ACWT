const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');
const { signAccessToken } = require('../src/utils/jwt');
const { computeCharges, computeAdvance } = require('../src/services/settings.service');
const selfService = require('../src/services/orderSelfService');

const day = (offset) => {
  const d = new Date(Date.now() + 330 * 60 * 1000 + offset * 86400000);
  return d.toISOString().slice(0, 10);
};

describe('checkout charges', () => {
  const settings = { shippingFee: 80, freeShippingAbove: 999, codFee: 49, codEnabled: true };

  it('charges shipping below the free threshold and waives it above', () => {
    // shippingSource says WHERE the number came from (PRD H6.10); the number itself
    // is unchanged.
    expect(computeCharges(settings, 500, 'payu')).toEqual({ shippingFee: 80, codFee: 0, shippingSource: 'flat' });
    expect(computeCharges(settings, 999, 'payu')).toEqual({ shippingFee: 0, codFee: 0, shippingSource: 'free-threshold' });
  });

  it('adds the COD fee only for cash on delivery', () => {
    expect(computeCharges(settings, 500, 'cod')).toEqual({ shippingFee: 80, codFee: 49, shippingSource: 'flat' });
    expect(computeCharges(settings, 2000, 'cod')).toEqual({ shippingFee: 0, codFee: 49, shippingSource: 'free-threshold' });
  });

  it('is all free with the default settings', () => {
    expect(computeCharges({ shippingFee: 0, freeShippingAbove: null, codFee: 0, codEnabled: true }, 100, 'cod')).toEqual({
      shippingFee: 0,
      codFee: 0,
      // No threshold set, so this is the flat fee — which happens to be zero.
      shippingSource: 'flat'
    });
  });
});

describe('high-risk COD advance', () => {
  const settings = {
    codAdvanceEnabled: true,
    codAdvanceAbove: 1500,
    codAdvanceAmount: 49,
    codAdvanceHighAbove: 5000,
    codAdvanceHighAmount: 99
  };

  it('asks for nothing on prepaid orders, small COD orders, or when switched off', () => {
    expect(computeAdvance(settings, 8000, 'payu')).toBe(0);
    expect(computeAdvance(settings, 1499, 'cod')).toBe(0);
    expect(computeAdvance({ ...settings, codAdvanceEnabled: false }, 8000, 'cod')).toBe(0);
  });

  it('asks for the base advance from the threshold, and the higher one for big orders', () => {
    expect(computeAdvance(settings, 1500, 'cod')).toBe(49);
    expect(computeAdvance(settings, 4999, 'cod')).toBe(49);
    expect(computeAdvance(settings, 5000, 'cod')).toBe(99);
  });

  it('has no second tier when the high threshold is unset', () => {
    expect(computeAdvance({ ...settings, codAdvanceHighAbove: null }, 20000, 'cod')).toBe(49);
  });

  it('never lets the advance swallow the whole order', () => {
    expect(computeAdvance({ ...settings, codAdvanceAbove: 0, codAdvanceAmount: 500 }, 400, 'cod')).toBe(0);
    expect(computeAdvance({ ...settings, codAdvanceAmount: 0 }, 2000, 'cod')).toBe(0);
  });
});

describe('delivery date rules', () => {
  it('accepts tomorrow through 14 days ahead', () => {
    expect(selfService.parsePreferredDate(day(1))).toBeInstanceOf(Date);
    expect(selfService.parsePreferredDate(day(14))).toBeInstanceOf(Date);
  });

  it('rejects today, the past, too far ahead, and nonsense', () => {
    expect(() => selfService.parsePreferredDate(day(0))).toThrow();
    expect(() => selfService.parsePreferredDate(day(-2))).toThrow();
    expect(() => selfService.parsePreferredDate(day(15))).toThrow();
    expect(() => selfService.parsePreferredDate('2026-02-31')).toThrow();
    expect(() => selfService.parsePreferredDate('tomorrow')).toThrow();
  });

  it('treats an empty date as "no preference"', () => {
    expect(selfService.parsePreferredDate('')).toBeNull();
    expect(selfService.parsePreferredDate(undefined)).toBeNull();
  });
});

describe('which buttons an order gets', () => {
  const base = { shiprocketOrderId: null, awbCode: null };

  it('allows cancel and address edit only before dispatch', () => {
    expect(selfService.withActions({ ...base, status: 'pending' }).canCancel).toBe(true);
    expect(selfService.withActions({ ...base, status: 'paid' }).canEditAddress).toBe(true);
    expect(selfService.withActions({ ...base, status: 'packed' }).canCancel).toBe(false);
    expect(selfService.withActions({ ...base, status: 'shipped' }).canCancel).toBe(false);
    expect(selfService.withActions({ ...base, status: 'paid', shiprocketOrderId: 'sr1' }).canCancel).toBe(false);
    expect(selfService.withActions({ ...base, status: 'cancelled' }).canCancel).toBe(false);
  });

  it('allows rescheduling until it is delivered or cancelled', () => {
    expect(selfService.withActions({ ...base, status: 'shipped' }).canReschedule).toBe(true);
    expect(selfService.withActions({ ...base, status: 'delivered' }).canReschedule).toBe(false);
    expect(selfService.withActions({ ...base, status: 'cancelled' }).canReschedule).toBe(false);
  });
});

describe('POST /orders/:id/cancel', () => {
  const user = { id: 'u1', email: 'a@b.com', name: 'A', phone: null, phoneVerified: true, role: 'USER' };
  const token = () => {
    mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
    return signAccessToken(user);
  };

  const order = (over = {}) => ({
    id: 'o1',
    userId: 'u1',
    status: 'paid',
    paymentMethod: 'payu',
    shiprocketOrderId: null,
    awbCode: null,
    couponId: 'c1',
    orderItems: [{ productId: 'p1', quantity: 2 }],
    address: {},
    ...over
  });

  let calls;
  beforeEach(() => {
    calls = { stock: [], coupon: [], tracking: [] };
    mockModels.Order.findFirst = jest.fn(async () => order());
    mockModels.Order.findUnique = jest.fn(async () => order({ status: 'cancelled' }));
    mockModels.OrderTracking.create = jest.fn(async ({ data }) => {
      calls.tracking.push(data.statusLabel);
      return data;
    });
    mockModels.prisma.$transaction = async (fn) =>
      fn({
        order: { updateMany: jest.fn(async (args) => { calls.update = args; return { count: calls.raceLost ? 0 : 1 }; }) },
        product: { update: jest.fn(async (args) => { calls.stock.push(args); }) },
        coupon: { updateMany: jest.fn(async (args) => { calls.coupon.push(args); }) }
      });
  });

  const cancel = (body = {}) => request(app).post('/api/v1/orders/o1/cancel').set('Authorization', `Bearer ${token()}`).send(body);

  it('requires login', async () => {
    await request(app).post('/api/v1/orders/o1/cancel').expect(401);
  });

  it('cancels an undispatched paid order, restores stock and the coupon, and flags the refund', async () => {
    const res = await cancel({ reason: 'Ordered by mistake' });
    expect(res.status).toBe(200);
    expect(calls.update.data).toMatchObject({ status: 'cancelled', cancelReason: 'Ordered by mistake', refundRequired: true });
    expect(calls.stock[0].data.stockQuantity).toEqual({ increment: 2 });
    expect(calls.coupon).toHaveLength(1);
    expect(calls.tracking).toEqual(['Order Cancelled by Customer (Refund Due)']);
  });

  it('refunds the advance of a COD order that was paid online first', async () => {
    mockModels.Order.findFirst = jest.fn(async () => order({ status: 'paid', paymentMethod: 'cod', advanceAmount: '99' }));
    await cancel().expect(200);
    expect(calls.update.data.refundRequired).toBe(true);
  });

  it('does not flag a refund for an unpaid or COD order', async () => {
    mockModels.Order.findFirst = jest.fn(async () => order({ status: 'pending', paymentMethod: 'cod' }));
    await cancel().expect(200);
    expect(calls.update.data.refundRequired).toBe(false);
  });

  it('refuses once the order has been dispatched', async () => {
    mockModels.Order.findFirst = jest.fn(async () => order({ status: 'packed', shiprocketOrderId: 'sr1' }));
    const res = await cancel();
    expect(res.status).toBe(409);
    expect(calls.update).toBeUndefined();
  });

  it('loses gracefully if the admin dispatches it at the same moment', async () => {
    calls.raceLost = true;
    const res = await cancel();
    expect(res.status).toBe(409);
    expect(calls.stock).toHaveLength(0);
  });

  it("never touches someone else's order", async () => {
    mockModels.Order.findFirst = jest.fn(async () => null); // owner filter found nothing
    expect((await cancel()).status).toBe(404);
    expect(mockModels.Order.findFirst.mock.calls[0][0].where).toEqual({ id: 'o1', userId: 'u1' });
  });
});
