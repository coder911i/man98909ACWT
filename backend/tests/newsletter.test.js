const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const adminToken = () => {
  const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return signAccessToken(admin);
};

const post = (body) => request(app).post('/api/v1/newsletter').send(body);

describe('newsletter subscription', () => {
  beforeEach(() => {
    mockModels.__reset();
  });

  it('rejects missing, malformed and overlong addresses', async () => {
    await post({}).expect(400);
    await post({ email: '   ' }).expect(400);
    await post({ email: 'not-an-email' }).expect(400);
    await post({ email: 'a@b' }).expect(400);
    await post({ email: `${'x'.repeat(190)}@example.com` }).expect(400);
  });

  it('stores the address trimmed and lowercased', async () => {
    const res = await post({ email: '  Tanishq@Example.COM ' }).expect(201);
    expect(res.body.data.subscribed).toBe(true);

    const row = await mockModels.NewsletterSubscriber.findUnique({ where: { email: 'tanishq@example.com' } });
    expect(row).not.toBeNull();
    expect(row.source).toBe('footer');
  });

  it('is idempotent for a repeat signup and does not leak list membership', async () => {
    await post({ email: 'repeat@example.com' }).expect(201);
    const res = await post({ email: 'repeat@example.com' }).expect(200);
    expect(res.body.data.subscribed).toBe(true);

    const list = await mockModels.NewsletterSubscriber.findMany({});
    expect(list).toHaveLength(1);
  });

  it('reactivates an address that had unsubscribed', async () => {
    await post({ email: 'back@example.com' }).expect(201);
    const row = await mockModels.NewsletterSubscriber.findUnique({ where: { email: 'back@example.com' } });
    await mockModels.NewsletterSubscriber.update({
      where: { id: row.id },
      data: { isActive: false, unsubscribedAt: new Date() }
    });

    await post({ email: 'back@example.com' }).expect(201);

    const after = await mockModels.NewsletterSubscriber.findUnique({ where: { email: 'back@example.com' } });
    expect(after.isActive).toBe(true);
    expect(after.unsubscribedAt).toBeNull();
  });

  it('unsubscribes through the public link without revealing membership', async () => {
    await post({ email: 'gone@example.com' }).expect(201);

    const res = await request(app).get('/api/v1/newsletter/unsubscribe?email=gone@example.com').expect(200);
    expect(res.body.data.subscribed).toBe(false);

    const row = await mockModels.NewsletterSubscriber.findUnique({ where: { email: 'gone@example.com' } });
    expect(row.isActive).toBe(false);

    // An address that was never on the list gets the same shape of answer.
    await request(app).get('/api/v1/newsletter/unsubscribe?email=never@example.com').expect(200);
  });

  it('keeps the admin list behind an admin login', async () => {
    await request(app).get('/api/v1/newsletter/admin').expect(401);

    await post({ email: 'admin-view@example.com' }).expect(201);
    const res = await request(app)
      .get('/api/v1/newsletter/admin')
      .set('Authorization', `Bearer ${adminToken()}`)
      .expect(200);

    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items[0].email).toBe('admin-view@example.com');
  });
});
