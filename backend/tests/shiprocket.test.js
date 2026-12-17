// Shiprocket is configured before the service is loaded (the settings are read at start-up).
process.env.SHIPROCKET_EMAIL = 'api@example.com';
process.env.SHIPROCKET_PASSWORD = 'secret';
process.env.SHIPROCKET_PICKUP_LOCATION = 'Primary';
process.env.SHIPROCKET_PICKUP_POSTCODE = '251001';

const shiprocket = require('../src/services/shiprocket.service');

const reply = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });
let calls;
const route = (handlers) => {
  global.fetch = jest.fn(async (url, options = {}) => {
    calls.push({ url: String(url), options });
    for (const [match, response] of Object.entries(handlers)) {
      if (String(url).includes(match)) return response;
    }
    return reply({}, false, 404);
  });
};

beforeEach(() => {
  calls = [];
});

describe('checkServiceability', () => {
  const login = () => reply({ token: 'tok-1' });

  it('asks Shiprocket from the pickup PIN to the buyer PIN, and reads the days', async () => {
    route({
      '/auth/login': login(),
      '/courier/serviceability/': reply({ data: { available_courier_companies: [{ estimated_delivery_days: '3' }, { estimated_delivery_days: 5 }, { estimated_delivery_days: null }] } })
    });
    const result = await shiprocket.checkServiceability('110001', { cod: true, weight: 0.8 });
    // PRD H6.10: the freight quote travels with the answer. Null here because this
    // fixture's couriers carry no price — not because delivery is free.
    expect(result).toEqual({
      serviceable: true, minDays: 3, maxDays: 5,
      freight: null, codCharge: null, courier: null
    });

    const call = calls.find((c) => c.url.includes('/courier/serviceability/'));
    const query = new URL(call.url).searchParams;
    expect(Object.fromEntries(query)).toEqual({ pickup_postcode: '251001', delivery_postcode: '110001', cod: '1', weight: '0.8' });
    expect(call.options.headers.Authorization).toMatch(/^Bearer /);
  });

  it('prepaid is cod=0 and the default parcel weight is used', async () => {
    route({ '/auth/login': login(), '/courier/serviceability/': reply({ data: { available_courier_companies: [{ estimated_delivery_days: 4 }] } }) });
    await shiprocket.checkServiceability('110001');
    const query = new URL(calls.find((c) => c.url.includes('serviceability')).url).searchParams;
    expect(query.get('cod')).toBe('0');
    expect(Number(query.get('weight'))).toBeGreaterThan(0);
  });

  it('an empty list of couriers means the PIN is not served', async () => {
    route({ '/auth/login': login(), '/courier/serviceability/': reply({ data: { available_courier_companies: [] } }) });
    expect(await shiprocket.checkServiceability('110001')).toEqual({
      serviceable: false, minDays: null, maxDays: null,
      freight: null, codCharge: null, courier: null
    });
  });

  it('an answer it cannot read is unknown (null), never "not serviceable"', async () => {
    route({ '/auth/login': login(), '/courier/serviceability/': reply({ message: 'something else' }) });
    expect(await shiprocket.checkServiceability('110001')).toBeNull();
  });

  it('an explicit 404 inside the answer means not served', async () => {
    route({ '/auth/login': login(), '/courier/serviceability/': reply({ status: 404, message: 'no courier' }) });
    expect(await shiprocket.checkServiceability('110001')).toMatchObject({ serviceable: false });
  });

  it('a failing request throws, so the caller can fall back', async () => {
    route({ '/auth/login': login(), '/courier/serviceability/': reply({ message: 'boom' }, false, 500) });
    await expect(shiprocket.checkServiceability('110001')).rejects.toBeTruthy();
  });
});

describe('createShipmentOrder - what Shiprocket is told', () => {
  const order = {
    orderNumber: 'AST-2026-00008',
    createdAt: new Date('2026-10-18T10:00:00Z'),
    paymentMethod: 'cod',
    total: '2129',
    advanceAmount: '99',
    shippingFee: '99',
    codFee: '30',
    discountAmount: '0',
    prepaidDiscount: '0',
    address: { fullName: 'Asha Rao', phone: '9876543210', line1: 'Flat 4B', line2: 'MG Road', landmark: 'Near the metro', city: 'New Delhi', state: 'Delhi', pincode: '110005' },
    orderItems: [{ productName: '5 Mukhi', productId: 'p1', quantity: 2, unitPrice: '1000' }]
  };

  const send = async (over = {}) => {
    route({ '/auth/login': reply({ token: 'tok-1' }), '/orders/create/adhoc': reply({ order_id: 11, shipment_id: 22, status: 'NEW' }) });
    await shiprocket.createShipmentOrder({ ...order, ...over }, 'asha@example.com');
    return JSON.parse(calls.find((c) => c.url.includes('/orders/create/adhoc')).options.body);
  };

  it('sends the house, street and landmark as separate address lines', async () => {
    const payload = await send();
    expect(payload.billing_address).toBe('Flat 4B, MG Road');
    expect(payload.billing_address_2).toBe('Near the metro');
  });

  it('copes with an older address that has only line1', async () => {
    const payload = await send({ address: { ...order.address, line2: null, landmark: null } });
    expect(payload.billing_address).toBe('Flat 4B');
    expect(payload.billing_address_2).toBe('');
  });

  it('a COD order collects only the balance; the advance and any discounts are listed as discounts', async () => {
    const payload = await send({ discountAmount: '100', prepaidDiscount: '0' });
    expect(payload.payment_method).toBe('COD');
    expect(payload.sub_total).toBe(2030); // 2129 - 99 advance
    expect(payload.total_discount).toBe(199); // 100 coupon + 99 advance
  });

  it('includes the prepaid discount in the discounts of an online order', async () => {
    const payload = await send({ paymentMethod: 'payu', advanceAmount: '0', prepaidDiscount: '50', total: '1950' });
    expect(payload.payment_method).toBe('Prepaid');
    expect(payload.total_discount).toBe(50);
  });
});
