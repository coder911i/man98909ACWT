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

const point = (overrides = {}) => ({
  id: 'c1',
  section: 'why-choose-us',
  title: '100% Original',
  detail: 'Natural Rudraksha and gemstones, as described.',
  sortOrder: 0,
  isActive: true,
  ...overrides,
});

describe("editable homepage copy", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.ContentPoint.findMany = jest.fn(async () => [point()]);
    mockModels.ContentPoint.findUnique = async () => point();
    mockModels.ContentPoint.create = jest.fn(async ({ data }) => ({ id: 'c2', ...data }));
    mockModels.ContentPoint.update = jest.fn(async ({ data }) => ({ ...point(), ...data }));
    mockModels.ContentPoint.delete = jest.fn(async () => ({}));
  });

  it("serves the points for a known section", async () => {
    const res = await request(app).get('/api/v1/content/why-choose-us').expect(200);
    expect(res.body.data.points).toHaveLength(1);
    expect(res.body.data.points[0].title).toBe('100% Original');
  });

  it("only asks for active points in that section", async () => {
    await request(app).get('/api/v1/content/why-choose-us').expect(200);

    expect(mockModels.ContentPoint.findMany.mock.calls[0][0].where).toEqual({
      section: 'why-choose-us',
      isActive: true,
    });
  });

  it("404s on a section nothing renders", async () => {
    await request(app).get('/api/v1/content/made-up-section').expect(404);
  });

  it("keeps the admin list behind the admin role", async () => {
    await request(app).get('/api/v1/content/admin/list').expect(401);
    await request(app)
      .get('/api/v1/content/admin/list')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("creates a point", async () => {
    const res = await request(app)
      .post('/api/v1/content/admin')
      .set(asAdmin())
      .send({ section: 'why-choose-us', title: 'Lab Certified', detail: 'Details on the page.' })
      .expect(201);

    expect(res.body.data.point.title).toBe('Lab Certified');
  });

  it("refuses an unknown section and a missing title", async () => {
    await request(app)
      .post('/api/v1/content/admin')
      .set(asAdmin())
      .send({ section: 'nope', title: 'X' })
      .expect(400);

    await request(app)
      .post('/api/v1/content/admin')
      .set(asAdmin())
      .send({ section: 'why-choose-us' })
      .expect(400);
  });

  it("hides a point without deleting it", async () => {
    await request(app)
      .put('/api/v1/content/admin/c1')
      .set(asAdmin())
      .send({ isActive: false })
      .expect(200);

    expect(mockModels.ContentPoint.update.mock.calls[0][0].data.isActive).toBe(false);
  });

  it("refuses to blank an existing title", async () => {
    await request(app).put('/api/v1/content/admin/c1').set(asAdmin()).send({ title: '  ' }).expect(400);
    expect(mockModels.ContentPoint.update).not.toHaveBeenCalled();
  });

  it("404s on a point that does not exist", async () => {
    mockModels.ContentPoint.findUnique = async () => null;

    await request(app).put('/api/v1/content/admin/nope').set(asAdmin()).send({ title: 'x' }).expect(404);
    await request(app).delete('/api/v1/content/admin/nope').set(asAdmin()).expect(404);
  });

  it("deletes a point", async () => {
    await request(app).delete('/api/v1/content/admin/c1').set(asAdmin()).expect(200);
    expect(mockModels.ContentPoint.delete).toHaveBeenCalled();
  });
});
