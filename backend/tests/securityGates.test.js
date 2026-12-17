// Security gate for AD-08 (inventory) and AD-09 (CSV export).
// These tests exist because quoting alone does not stop a spreadsheet from
// executing a cell: a value starting with = + - @ TAB or CR is a formula.
const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const tokenFor = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return signAccessToken(admin);
};
const asAdmin = () => ({ Authorization: `Bearer ${tokenFor()}` });

const order = (overrides = {}) => ({
  orderNumber: 'ORD-1',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  user: { name: 'Asha', email: 'asha@example.com' },
  guestName: null,
  guestEmail: null,
  subtotal: 100,
  discountAmount: 0,
  shippingFee: 0,
  total: 100,
  status: 'paid',
  paymentMethod: 'payu',
  _count: { orderItems: 1 },
  ...overrides,
});

const csvRows = (text) => text.trim().split('\n');

describe('CSV export — spreadsheet formula injection', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findMany = async () => [order()];
  });

  const dangerous = [
    ['equals', '=HYPERLINK("http://evil.test","click")'],
    ['plus', '+1+1'],
    ['minus', '-2+3'],
    ['at', '@SUM(1+1)'],
    ['tab', '\tcmd'],
    ['carriage return', '\rcmd'],
  ];

  it.each(dangerous)('neutralises a customer name starting with %s', async (_label, payload) => {
    mockModels.Order.findMany = async () => [order({ user: null, guestName: payload, guestEmail: 'x@example.com' })];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    const row = csvRows(res.text)[1];

    // The raw formula must never appear at the start of a cell. A leading
    // apostrophe is the spreadsheet-safe neutraliser.
    expect(row).not.toMatch(/(^|,)"?=/);
    expect(row).not.toMatch(/(^|,)"?\+/);
    expect(row).not.toMatch(/(^|,)"?@/);
    expect(row).toContain("'");
  });
});


describe('CSV export — leading whitespace must not hide a formula', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findMany = async () => [order()];
  });

  const hidden = [
    ['space', ' =1+1'],
    ['tab', '\t=1+1'],
    ['carriage return', '\r=1+1'],
    ['newline', '\n=1+1'],
    ['space plus', ' +1+1'],
    ['tab at-sign', '\t@SUM(1+1)'],
  ];

  it.each(hidden)('neutralises a value whose first visible character is a formula after %s', async (_label, payload) => {
    mockModels.Order.findMany = async () => [order({ user: null, guestName: payload, guestEmail: 'x@example.com' })];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    const row = csvRows(res.text)[1];

    // The customer cell must carry the neutralising apostrophe...
    expect(row).toContain("'");
    // ...and no cell may *begin* with a formula character. The apostrophe is
    // the guard, so it is checked in place rather than stripped first.
    expect(row).not.toMatch(/(^|,)"?[=+\-@]/);
  });

  it('leaves ordinary text and numeric cells untouched', async () => {
    mockModels.Order.findMany = async () => [order()];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    const cells = csvRows(res.text)[1].split(',');

    // Customer name and every money column keep their original form.
    expect(cells[2]).toBe('Asha');
    expect(cells[5]).toBe('100');
    expect(cells[8]).toBe('100');
    expect(cells.join(',')).not.toContain("'");
  });

  it('still quotes a neutralised cell that also contains a comma', async () => {
    mockModels.Order.findMany = async () => [
      order({ user: null, guestName: ' =1+1, "Ravi"', guestEmail: 'x@example.com' })
    ];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    const row = csvRows(res.text)[1];

    // Prefix first, then quote, with the inner quote doubled.
    expect(row).toContain('"\' =1+1, ""Ravi"""');
  });
});

describe('CSV export — encoding edge cases', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Order.findMany = async () => [order()];
  });

  it('keeps commas, quotes, newlines and unicode inside one cell', async () => {
    mockModels.Order.findMany = async () => [
      order({ user: null, guestName: 'Rao, "Ravi"\nSecond line — रवि', guestEmail: 'x@example.com' })
    ];

    const res = await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);
    expect(res.text).toContain('"Rao, ""Ravi""');
    expect(res.text).toContain('रवि');
  });

  it('uses a UTC-consistent inclusive end of day', async () => {
    mockModels.Order.findMany = jest.fn(async () => []);

    await request(app)
      .get('/api/v1/orders/admin/export?from=2026-12-01&to=2026-12-01')
      .set(asAdmin())
      .expect(200);

    const { where } = mockModels.Order.findMany.mock.calls[0][0];
    expect(where.createdAt.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    // Local setHours() would make this 18:29:59Z on an IST server.
    expect(where.createdAt.lte.toISOString()).toBe('2026-12-01T23:59:59.999Z');
  });

  it('orders deterministically when two orders share a timestamp', async () => {
    mockModels.Order.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);

    const { orderBy } = mockModels.Order.findMany.mock.calls[0][0];
    expect(orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
  });

  it('keeps the filename free of user input', async () => {
    const res = await request(app)
      .get('/api/v1/orders/admin/export?from=2026-12-01&to=2026-12-02')
      .set(asAdmin())
      .expect(200);

    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="orders-2026-12-01-to-2026-12-02\.csv"$/);
  });
});

describe('inventory batch validation', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findMany = async () => [{ id: 'p1' }];
    mockModels.Product.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
  });

  const patch = (body) => request(app).patch('/api/v1/products/admin/inventory').set(asAdmin()).send(body);

  it.each([
    ['negative', -1],
    ['decimal', 1.5],
    ['numeric string decimal', '1.5'],
    ['null', null],
    ['empty string', ''],
    ['text', 'abc'],
    ['above the cap', 1000001],
  ])('rejects %s stock values without writing', async (_label, value) => {
    await patch({ updates: [{ id: 'p1', stockQuantity: value }] }).expect(400);
    expect(mockModels.Product.update).not.toHaveBeenCalled();
  });

  it('accepts a valid integer at the boundary', async () => {
    await patch({ updates: [{ id: 'p1', stockQuantity: 1000000 }] }).expect(200);
  });
});
