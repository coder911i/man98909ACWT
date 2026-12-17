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

/**
 * Regression for a bug that made every product edit fail.
 *
 * updateProduct writes `braceletSizes` and `material`, but neither was taken out
 * of req.body — so the `if (braceletSizes !== undefined)` line threw
 * "braceletSizes is not defined" and the endpoint answered 500 for any update
 * that got that far. The admin product form was broken.
 */
describe("product update — fields the controller writes", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findUnique = async ({ where }) =>
      where && where.id ? { id: 'p1', name: 'Bead', categoryId: 'c1' } : null;
    mockModels.Product.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
  });

  it("does not throw when braceletSizes or material are absent", async () => {
    const res = await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ name: 'Bead renamed' });

    expect(res.status).not.toBe(500);
  });

  it("stores braceletSizes and material when they are sent", async () => {
    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ name: 'Bead', braceletSizes: '6,7,8', material: 'Rudraksha, thread' })
      .expect(200);

    const { data } = mockModels.Product.update.mock.calls[0][0];
    expect(data.braceletSizes).toBe('6,7,8');
    expect(data.material).toBe('Rudraksha, thread');
  });

  it("clears them when an explicit empty value is sent", async () => {
    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ name: 'Bead', braceletSizes: '', material: '' })
      .expect(200);

    const { data } = mockModels.Product.update.mock.calls[0][0];
    expect(data.braceletSizes).toBeNull();
    expect(data.material).toBeNull();
  });
});
