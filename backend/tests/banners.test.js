const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'a1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'u1', email: 'c@example.com', name: 'Cust', phone: null, role: 'USER' };
const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

const banner = (overrides = {}) => ({
  id: 'b1',
  title: 'Rudraksha for every intention',
  subtitle: null,
  isActive: true,
  sortOrder: 0,
  startsAt: null,
  endsAt: null,
  ...overrides,
});

describe("homepage banners", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Banner.findMany = jest.fn(async () => [banner()]);
    mockModels.Banner.findUnique = async () => banner();
    mockModels.Banner.create = jest.fn(async ({ data }) => ({ id: 'b2', ...data }));
    mockModels.Banner.update = jest.fn(async ({ data }) => ({ ...banner(), ...data }));
    mockModels.Banner.delete = jest.fn(async () => ({}));
  });

  it("serves active banners publicly", async () => {
    const res = await request(app).get('/api/v1/banners').expect(200);
    expect(res.body.data.banners).toHaveLength(1);
  });

  it("only asks the database for banners that are live right now", async () => {
    await request(app).get('/api/v1/banners').expect(200);

    const { where } = mockModels.Banner.findMany.mock.calls[0][0];
    expect(where.isActive).toBe(true);
    // A banner with a start or end date must be filtered by it.
    expect(JSON.stringify(where)).toContain('startsAt');
    expect(JSON.stringify(where)).toContain('endsAt');
  });

  it("keeps the admin list behind the admin role", async () => {
    await request(app).get('/api/v1/banners/admin').expect(401);
    await request(app)
      .get('/api/v1/banners/admin')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("creates a banner", async () => {
    const res = await request(app)
      .post('/api/v1/banners/admin')
      .set(asAdmin())
      .send({ title: 'Diwali offer', subtitle: 'Up to 20% off' })
      .expect(201);

    expect(res.body.data.banner.title).toBe('Diwali offer');
  });

  it("refuses a banner with no title", async () => {
    await request(app)
      .post('/api/v1/banners/admin')
      .set(asAdmin())
      .send({ subtitle: 'No title here' })
      .expect(400);
  });

  it("toggles a banner off without deleting it", async () => {
    await request(app)
      .put('/api/v1/banners/admin/b1')
      .set(asAdmin())
      .send({ isActive: false })
      .expect(200);

    const { data } = mockModels.Banner.update.mock.calls[0][0];
    expect(data.isActive).toBe(false);
  });

  it("refuses to empty an existing title", async () => {
    await request(app)
      .put('/api/v1/banners/admin/b1')
      .set(asAdmin())
      .send({ title: '   ' })
      .expect(400);

    expect(mockModels.Banner.update).not.toHaveBeenCalled();
  });

  it("404s on a banner that does not exist", async () => {
    mockModels.Banner.findUnique = async () => null;

    await request(app).put('/api/v1/banners/admin/nope').set(asAdmin()).send({ title: 'x' }).expect(404);
    await request(app).delete('/api/v1/banners/admin/nope').set(asAdmin()).expect(404);
  });

  it("deletes a banner", async () => {
    await request(app).delete('/api/v1/banners/admin/b1').set(asAdmin()).expect(200);
    expect(mockModels.Banner.delete).toHaveBeenCalled();
  });
});
