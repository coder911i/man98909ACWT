const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const { redact, buildAuditData, MAX_METADATA_BYTES } = require('../src/services/audit.service');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };

const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, customer].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};

const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

describe('audit trail — access control', () => {
  beforeEach(() => mockModels.__reset());

  it('has no write endpoint at all', async () => {
    // Audit rows are a side effect of the action, never something an admin
    // posts. A missing route is the strongest guarantee available.
    for (const method of ['post', 'put', 'patch', 'delete']) {
      await request(app)[method]('/api/v1/audit').set(asAdmin()).send({}).expect(404);
    }
  });

  it('is admin only', async () => {
    await request(app).get('/api/v1/audit').expect(401);
    await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it('returns the trail newest first with filters applied', async () => {
    mockModels.AuditLog.findMany = jest.fn(async () => []);
    mockModels.AuditLog.count = jest.fn(async () => 0);

    const res = await request(app)
      .get('/api/v1/audit?action=inventory.adjust&entityType=product&limit=10')
      .set(asAdmin())
      .expect(200);

    const { where, orderBy } = mockModels.AuditLog.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ action: 'inventory.adjust', entityType: 'product' });
    expect(orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
    expect(res.body.data).toMatchObject({ total: 0, page: 1, limit: 10 });
  });
});

describe('audit trail — attribution', () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findMany = async () => [
      { id: 'p1', name: '5 Mukhi', stockQuantity: 12 }
    ];
    mockModels.Product.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
  });

  it('records an inventory change inside the same transaction as the write', async () => {
    const create = jest.fn(async ({ data }) => ({ id: 'audit-1', ...data }));
    mockModels.AuditLog.create = create;

    await request(app)
      .patch('/api/v1/products/admin/inventory')
      .set(asAdmin())
      .send({ updates: [{ id: 'p1', stockQuantity: 4 }] })
      .expect(200);

    expect(create).toHaveBeenCalledTimes(1);
    const { data } = create.mock.calls[0][0];

    expect(data.actorId).toBe('admin-1');
    expect(data.actorEmail).toBe('admin@example.com');
    expect(data.action).toBe('inventory.adjust');
    expect(data.entityType).toBe('product');
    expect(data.metadata.changes).toEqual([
      { productId: 'p1', name: '5 Mukhi', from: 12, to: 4 }
    ]);
  });

  it('records a CSV export with the window and row count, not the rows', async () => {
    const create = jest.fn(async ({ data }) => ({ id: 'audit-2', ...data }));
    mockModels.AuditLog.create = create;
    mockModels.Order.findMany = async () => [
      {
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
        _count: { orderItems: 1 }
      }
    ];

    await request(app).get('/api/v1/orders/admin/export').set(asAdmin()).expect(200);

    const { data } = create.mock.calls[0][0];
    expect(data.action).toBe('orders.export');
    expect(data.metadata.rowCount).toBe(1);
    // The customer must not appear anywhere in the audit row.
    expect(JSON.stringify(data)).not.toContain('asha@example.com');
    expect(JSON.stringify(data)).not.toContain('Asha');
  });
});

describe('audit trail — sensitive data redaction', () => {
  it('never stores values under a sensitive key', () => {
    const safe = redact({
      password: 'hunter2',
      refreshToken: 'abc',
      apiKey: 'k',
      cardNumber: '4111111111111111',
      nested: { clientSecret: 's', note: 'ok' }
    });

    expect(safe.password).toBe('[redacted]');
    expect(safe.refreshToken).toBe('[redacted]');
    expect(safe.apiKey).toBe('[redacted]');
    expect(safe.cardNumber).toBe('[redacted]');
    expect(safe.nested.clientSecret).toBe('[redacted]');
    expect(safe.nested.note).toBe('ok');
    expect(JSON.stringify(safe)).not.toContain('hunter2');
  });

  it('caps depth, array length and total size', () => {
    const deep = { a: { b: { c: { d: { e: { f: 'too deep' } } } } } };
    expect(JSON.stringify(redact(deep))).toContain('[truncated]');

    const longArray = Array.from({ length: 60 }, (_, i) => i);
    const capped = redact(longArray);
    expect(capped).toHaveLength(51);
    expect(capped[50]).toBe('[10 more]');

    const data = buildAuditData({
      actor: admin,
      action: 'test',
      entityType: 'test',
      metadata: { blob: 'x'.repeat(9000) }
    });
    expect(JSON.stringify(data.metadata).length).toBeLessThan(MAX_METADATA_BYTES + 200);
  });
});

describe('audit trail — record integrity', () => {
  it('refuses to build an entry without an action or entity type', () => {
    expect(() => buildAuditData({ actor: admin, entityType: 'product' })).toThrow();
    expect(() => buildAuditData({ actor: admin, action: 'x' })).toThrow();
  });

  it('stamps the actor, action and request context on every row', () => {
    const data = buildAuditData({
      actor: admin,
      action: 'inventory.adjust',
      entityType: 'product',
      entityId: 'p1',
      req: { ip: '10.0.0.1', headers: { 'user-agent': 'jest' } }
    });

    expect(data).toMatchObject({
      actorId: 'admin-1',
      actorEmail: 'admin@example.com',
      action: 'inventory.adjust',
      entityType: 'product',
      entityId: 'p1',
      ipAddress: '10.0.0.1',
      userAgent: 'jest'
    });
  });

  it('keeps the model append-only: no updatedAt, no user relation', () => {
    const schema = fs.readFileSync(path.join(__dirname, '..', 'prisma', 'schema.prisma'), 'utf8');
    const block = schema.slice(schema.indexOf('model AuditLog'));
    const body = block.slice(0, block.indexOf('\n}'));

    expect(body).not.toContain('updatedAt');
    // A cascade delete on the actor would erase the record of what they did.
    expect(body).not.toContain('@relation');
  });
});
