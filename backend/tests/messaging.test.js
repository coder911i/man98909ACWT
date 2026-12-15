jest.mock('../src/config/mailer', () => ({ sendMail: jest.fn(async () => ({})) }));

const mockModels = require('./helpers/mockModels');
const config = require('../src/config/env');
const mailer = require('../src/config/mailer');
const messaging = require('../src/services/messaging.service');
const notification = require('../src/services/notification.service');

const originalConfig = { ...config };
const configure = (over = {}) => Object.assign(config, over);

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(config, originalConfig);
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
});
afterAll(() => Object.assign(config, originalConfig));

describe('toWhatsAppNumber', () => {
  it('turns common Indian formats into the country-code form WhatsApp wants', () => {
    ['9876543210', '+91 98765 43210', '09876543210', '919876543210', '+91-98765-43210'].forEach((p) => {
      expect(messaging.toWhatsAppNumber(p)).toBe('919876543210');
    });
  });
  it('rejects anything that is not a mobile number', () => {
    ['', null, undefined, '12345', '5876543210', '98765432101234', 'abc'].forEach((p) => expect(messaging.toWhatsAppNumber(p)).toBeNull());
  });
});

describe('sendMessage - drivers', () => {
  const send = () => messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['AST-1', 'Shipped']);

  it('sends nothing while switched off (the default)', async () => {
    configure({ MESSAGING_DRIVER: 'off' });
    expect(await send()).toEqual({ sent: false, skipped: 'messaging is switched off' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('console driver prints the message instead of sending it', async () => {
    configure({ MESSAGING_DRIVER: 'console', NODE_ENV: 'development' });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    expect(await send()).toMatchObject({ sent: true, driver: 'console' });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('to 919876543210: Order AST-1: Shipped'));
    log.mockRestore();
  });

  it('console driver is refused in production, so a missing config never looks like it worked', async () => {
    configure({ MESSAGING_DRIVER: 'console', NODE_ENV: 'production' });
    expect(await send()).toMatchObject({ sent: false, skipped: expect.stringMatching(/not allowed in production/) });
  });

  it('skips a number that is not a mobile, and an unknown driver', async () => {
    configure({ MESSAGING_DRIVER: 'console', NODE_ENV: 'development' });
    expect(await messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '12345', ['x', 'y'])).toMatchObject({ sent: false, skipped: 'no valid mobile number' });
    configure({ MESSAGING_DRIVER: 'carrier-pigeon' });
    expect(await send()).toMatchObject({ sent: false, skipped: expect.stringMatching(/unknown MESSAGING_DRIVER/) });
  });
});

describe('sendMessage - WhatsApp Cloud API', () => {
  const live = (over = {}) =>
    configure({
      MESSAGING_DRIVER: 'whatsapp_cloud',
      WHATSAPP_PHONE_NUMBER_ID: '1234567890',
      WHATSAPP_ACCESS_TOKEN: 'EAAB-token',
      WHATSAPP_API_VERSION: 'v21.0',
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
      WHATSAPP_TEMPLATE_ORDER_CONFIRMED: 'order_confirmed',
      WHATSAPP_TEMPLATE_COD_CONFIRM: 'cod_confirm',
      WHATSAPP_TEMPLATE_ORDER_STATUS: 'order_status',
      ...over
    });

  it('sends an approved template with the parameters in order', async () => {
    live();
    const result = await messaging.sendMessage(messaging.TYPES.COD_CONFIRM, '9876543210', ['Asha', 'AST-1', 'https://shop/confirm-order/abc']);
    expect(result).toEqual({ sent: true, driver: 'whatsapp_cloud' });

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe('https://graph.facebook.com/v21.0/1234567890/messages');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer EAAB-token');
    expect(JSON.parse(options.body)).toEqual({
      messaging_product: 'whatsapp',
      to: '919876543210',
      type: 'template',
      template: {
        name: 'cod_confirm',
        language: { code: 'en' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: 'Asha' }, { type: 'text', text: 'AST-1' }, { type: 'text', text: 'https://shop/confirm-order/abc' }] }]
      }
    });
  });

  it('a message type with no approved template is simply not sent', async () => {
    live({ WHATSAPP_TEMPLATE_ORDER_STATUS: undefined });
    expect(await messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['AST-1', 'Shipped'])).toMatchObject({ sent: false, skipped: expect.stringMatching(/no template configured/) });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('missing credentials are reported, not sent', async () => {
    live({ WHATSAPP_ACCESS_TOKEN: undefined });
    expect(await messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['a', 'b'])).toMatchObject({ sent: false, skipped: 'WhatsApp is not configured' });
  });

  it('an API error or a network failure never throws: the order must never fail because of a message', async () => {
    live();
    global.fetch = jest.fn(async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'Template not approved' } }) }));
    expect(await messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['a', 'b'])).toEqual({ sent: false, error: 'Template not approved' });

    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(async () => {
      throw new Error('network down');
    });
    await expect(messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['a', 'b'])).resolves.toEqual({ sent: false, error: 'network down' });
    log.mockRestore();
  });
});

describe('the three order messages', () => {
  const order = { orderNumber: 'AST-2026-00008', total: '2129', guestName: null, address: { fullName: 'Asha Rao', phone: '9876543210' }, user: null };
  beforeEach(() => configure({ MESSAGING_DRIVER: 'console', NODE_ENV: 'development' }));

  it('are addressed to the delivery phone, by first name, with the right numbers', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await messaging.sendOrderConfirmed(order);
    await messaging.sendCodConfirmRequest(order, 'https://shop/confirm-order/abc');
    await messaging.sendOrderStatus(order, 'Out for Delivery');
    const lines = log.mock.calls.map((c) => c[0]);
    expect(lines[0]).toContain('to 919876543210: Hi Asha, your order AST-2026-00008 (Rs 2129.00) has been confirmed');
    expect(lines[1]).toContain('please confirm your Cash on Delivery order AST-2026-00008: https://shop/confirm-order/abc');
    expect(lines[2]).toContain('Order AST-2026-00008: Out for Delivery');
    log.mockRestore();
  });

  it('fall back to the guest phone or the account phone when there is no address phone', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await messaging.sendOrderStatus({ ...order, address: null, guestPhone: '9123456780' }, 'Shipped');
    await messaging.sendOrderStatus({ ...order, address: null, user: { phone: '+919000000001' } }, 'Shipped');
    expect(log.mock.calls.map((c) => c[0].match(/to (\d+)/)[1])).toEqual(['919123456780', '919000000001']);
    log.mockRestore();
  });
});

// ------------------------------------------- which message goes with which status
describe('notifyOrderStatus - what the customer is told', () => {
  let spies;
  beforeEach(() => {
    configure({ MESSAGING_DRIVER: 'off' });
    spies = {
      confirmed: jest.spyOn(messaging, 'sendOrderConfirmed').mockResolvedValue({ sent: true }),
      cod: jest.spyOn(messaging, 'sendCodConfirmRequest').mockResolvedValue({ sent: true }),
      status: jest.spyOn(messaging, 'sendOrderStatus').mockResolvedValue({ sent: true })
    };
    mockModels.Order.findUnique = jest.fn(async () => ({
      id: 'o1',
      orderNumber: 'AST-1',
      total: '500',
      paymentMethod: 'cod',
      orderItems: [],
      codConfirmToken: 'tok',
      codConfirmedAt: null,
      address: { phone: '9876543210', fullName: 'A B' },
      user: null
    }));
    mockModels.EmailLog.create = jest.fn(async () => ({}));
  });
  afterEach(() => Object.values(spies).forEach((s) => s.mockRestore()));

  const none = () => expect([spies.confirmed, spies.cod, spies.status].map((s) => s.mock.calls.length)).toEqual([0, 0, 0]);

  it('says nothing while the order is not real yet (online payment pending)', async () => {
    await notification.sendOrderStatusMessage('o1', 'Order Placed');
    await notification.sendOrderStatusMessage('o1', 'Order Placed (COD - advance payment pending)');
    none();
  });

  it('a new COD order gets the one-click confirmation link', async () => {
    await notification.sendOrderStatusMessage('o1', 'Order Placed (COD)');
    expect(spies.cod).toHaveBeenCalledTimes(1);
    expect(spies.cod.mock.calls[0][1]).toMatch(/\/confirm-order\/tok$/);
    expect(spies.confirmed).not.toHaveBeenCalled();
  });

  it('a COD order that is already confirmed just gets the confirmation message', async () => {
    mockModels.Order.findUnique = jest.fn(async () => ({ id: 'o1', orderNumber: 'AST-1', total: '500', codConfirmToken: 'tok', codConfirmedAt: new Date(), address: { phone: '9876543210', fullName: 'A' } }));
    await notification.sendOrderStatusMessage('o1', 'Order Placed (COD)');
    expect(spies.cod).not.toHaveBeenCalled();
    expect(spies.confirmed).toHaveBeenCalledTimes(1);
  });

  it('a paid order, and a customer confirming a COD order, get "your order is confirmed"', async () => {
    await notification.sendOrderStatusMessage('o1', 'Payment Received / Paid');
    await notification.sendOrderStatusMessage('o1', 'COD Order Confirmed by Customer');
    expect(spies.confirmed).toHaveBeenCalledTimes(2);
  });

  it('packed, shipped, out for delivery, delivered and cancelled are status updates', async () => {
    for (const label of ['Packed', 'Shipment Created', 'Shipped', 'Out for Delivery', 'Delivered', 'Order Cancelled by Customer']) {
      await notification.sendOrderStatusMessage('o1', label);
    }
    expect(spies.status.mock.calls.map((c) => c[1])).toEqual(['Packed', 'Shipment Created', 'Shipped', 'Out for Delivery', 'Delivered', 'Order Cancelled by Customer']);
  });

  it('never throws, whatever goes wrong', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockModels.Order.findUnique = jest.fn(async () => {
      throw new Error('db down');
    });
    await expect(notification.sendOrderStatusMessage('o1', 'Shipped')).resolves.toMatchObject({ sent: false });
    mockModels.Order.findUnique = jest.fn(async () => null);
    await expect(notification.sendOrderStatusMessage('o1', 'Shipped')).resolves.toMatchObject({ sent: false });
    log.mockRestore();
  });

  it('notifyOrderStatus sends the email and the phone message together', async () => {
    const email = jest.spyOn(notification, 'sendOrderStatusEmail').mockResolvedValue({});
    // (notifyOrderStatus calls the module functions directly, so this checks the combined result shape)
    const result = await notification.notifyOrderStatus('o1', 'Shipped');
    expect(Object.keys(result)).toEqual(['email', 'message']);
    email.mockRestore();
  });
});

// ------------------------------------------------------------------- the email
describe('order email', () => {
  const emailOf = async (over = {}) => {
    mockModels.Order.findUnique = jest.fn(async () => ({
      id: 'o1',
      orderNumber: 'AST-2026-00008',
      status: 'pending',
      paymentMethod: 'cod',
      subtotal: '2000',
      shippingFee: '99',
      codFee: '30',
      discountAmount: '0',
      prepaidDiscount: '0',
      advanceAmount: '0',
      total: '2129',
      codConfirmToken: 'tok123',
      codConfirmedAt: null,
      estimatedDeliveryFrom: new Date('2026-10-22T06:00:00Z'),
      estimatedDeliveryTo: new Date('2026-10-24T06:00:00Z'),
      user: { email: 'asha@example.com' },
      guestEmail: null,
      orderItems: [{ productName: '5 Mukhi', quantity: 2, lineTotal: '2000' }],
      address: { fullName: 'Asha Rao' },
      ...over
    }));
    mockModels.EmailLog.create = jest.fn(async () => ({}));
    mailer.sendMail.mockClear();
    await notification.sendOrderStatusEmail('o1', 'Order Placed (COD)');
    return mailer.sendMail.mock.calls[0][0].html; // [0] is the customer's copy
  };

  it('a COD order carries the "Confirm your order" button, the delivery window and every charge', async () => {
    configure({ FRONTEND_URL: 'https://shop.example.com' });
    const html = await emailOf();
    expect(html).toContain('href="https://shop.example.com/confirm-order/tok123"');
    expect(html).toContain('Confirm your order');
    expect(html).toContain('Delivery by 22 Oct - 24 Oct');
    expect(html).toContain('Shipping');
    expect(html).toContain('COD fee');
  });

  it('shows the advance paid and the balance on delivery for partial COD', async () => {
    const html = await emailOf({ advanceAmount: '99' });
    expect(html).toContain('Paid online now');
    expect(html).toContain('₹99.00');
    expect(html).toContain('To pay on delivery');
    expect(html).toContain('₹2030.00');
  });

  it('shows the prepaid discount on an online order and no confirm button', async () => {
    const html = await emailOf({ paymentMethod: 'payu', prepaidDiscount: '50', codConfirmToken: null, codFee: '0' });
    expect(html).toContain('Prepaid discount');
    expect(html).toContain('- ₹50.00');
    expect(html).not.toContain('Confirm your order');
  });

  it('no confirm button once it is confirmed, cancelled or delivered', async () => {
    expect(await emailOf({ codConfirmedAt: new Date() })).not.toContain('Confirm your order');
    expect(await emailOf({ status: 'cancelled' })).not.toContain('Confirm your order');
    expect(await emailOf({ status: 'delivered' })).not.toContain('Confirm your order');
  });

  it('copes with an old order that has no delivery window or token', async () => {
    const html = await emailOf({ estimatedDeliveryFrom: null, estimatedDeliveryTo: null, codConfirmToken: null });
    expect(html).not.toContain('Delivery by');
    expect(html).not.toContain('Confirm your order');
  });
});
