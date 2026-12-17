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

describe("featured products (PRD R06)", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findMany = jest.fn(async () => []);
  });

  it("is public — the homepage needs it without a login", async () => {
    await request(app).get('/api/v1/products/featured').expect(200);
  });

  it("returns only products someone deliberately featured and that are active", async () => {
    await request(app).get('/api/v1/products/featured').expect(200);

    const { where } = mockModels.Product.findMany.mock.calls[0][0];
    expect(where).toEqual({ isFeatured: true, isActive: true });
  });

  it("caps the limit and defaults to eight", async () => {
    await request(app).get('/api/v1/products/featured').expect(200);
    expect(mockModels.Product.findMany.mock.calls[0][0].take).toBe(8);

    await request(app).get('/api/v1/products/featured?limit=999').expect(200);
    expect(mockModels.Product.findMany.mock.calls[1][0].take).toBe(24);
  });

  it("lets an admin feature a product through the update endpoint", async () => {
    mockModels.Product.findUnique = async ({ where }) =>
      where && where.id ? { id: 'p1', name: 'Bead', categoryId: 'c1' } : null;
    const update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.Product.update = update;

    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ name: 'Bead', isFeatured: true })
      .expect(200);

    expect(update.mock.calls[0][0].data.isFeatured).toBe(true);
  });

  it("lets an admin un-feature a product", async () => {
    mockModels.Product.findUnique = async ({ where }) =>
      where && where.id ? { id: 'p1', name: 'Bead', categoryId: 'c1' } : null;
    const update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.Product.update = update;

    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ name: 'Bead', isFeatured: false })
      .expect(200);

    expect(update.mock.calls[0][0].data.isFeatured).toBe(false);
  });

  it("leaves the flag alone when the field is not sent", async () => {
    mockModels.Product.findUnique = async ({ where }) =>
      where && where.id ? { id: 'p1', name: 'Bead', categoryId: 'c1' } : null;
    const update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
    mockModels.Product.update = update;

    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ name: 'Bead renamed' })
      .expect(200);

    expect(update.mock.calls[0][0].data.isFeatured).toBeUndefined();
  });
});
