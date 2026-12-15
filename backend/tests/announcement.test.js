const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const adminToken = () => {
  const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return signAccessToken(admin);
};

describe('announcement bar', () => {
  let created;

  beforeEach(() => {
    created = null;
    mockModels.Announcement.findMany = jest.fn(async () => []);
    mockModels.Announcement.create = jest.fn(async ({ data }) => {
      created = data;
      return { id: 'a1', ...data };
    });
  });

  const post = (body) =>
    request(app).post('/api/v1/announcements/admin').set('Authorization', `Bearer ${adminToken()}`).send(body);

  it('public list only requests active messages that are inside their schedule window', async () => {
    await request(app).get('/api/v1/announcements').expect(200);
    const { where } = mockModels.Announcement.findMany.mock.calls[0][0];
    expect(where.isActive).toBe(true);
    expect(where.AND).toHaveLength(2);
  });

  it('admin endpoints reject anonymous callers', async () => {
    await request(app).get('/api/v1/announcements/admin').expect(401);
    await request(app).post('/api/v1/announcements/admin').send({ text: 'hi' }).expect(401);
  });

  it('creates a message and normalises its fields', async () => {
    await post({ text: '  Flat 20% off on Rudraksha  ', linkUrl: '/shop/rudraksha', sortOrder: '2' }).expect(201);
    expect(created.text).toBe('Flat 20% off on Rudraksha');
    expect(created.linkUrl).toBe('/shop/rudraksha');
    expect(created.sortOrder).toBe(2);
  });

  it('rejects empty text, overlong text, unsafe links and inverted dates', async () => {
    await post({ text: '   ' }).expect(400);
    await post({ text: 'x'.repeat(301) }).expect(400);
    await post({ text: 'hi', linkUrl: 'javascript:alert(1)' }).expect(400);
    await post({ text: 'hi', linkUrl: '//evil.example.com' }).expect(400);
    await post({ text: 'hi', startsAt: '2026-12-02T00:00:00Z', endsAt: '2026-12-01T00:00:00Z' }).expect(400);
    expect(mockModels.Announcement.create).not.toHaveBeenCalled();
  });
});
