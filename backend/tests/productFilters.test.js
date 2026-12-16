const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');

/**
 * The shop page offers a Material filter. The API destructured almost every other
 * filter but not this one, so choosing a material returned the unfiltered list —
 * a silent no-op rather than an error.
 */
describe("product filters the shop actually sends", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Product.findMany = jest.fn(async () => []);
    mockModels.Product.count = jest.fn(async () => 0);
  });

  const whereOf = () => mockModels.Product.findMany.mock.calls[0][0].where;

  it("applies the material filter", async () => {
    await request(app).get('/api/v1/products?material=Rudraksha').expect(200);
    expect(whereOf().material).toBe('Rudraksha');
  });

  it("applies the bead size filter", async () => {
    await request(app).get('/api/v1/products?beadSizeMm=18').expect(200);
    expect(whereOf().beadSizeMm).toBe('18');
  });

  it("applies mukhi and origin together with material", async () => {
    await request(app)
      .get('/api/v1/products?material=Rudraksha&mukhiCount=5&origin=Nepal')
      .expect(200);

    const where = whereOf();
    expect(where.material).toBe('Rudraksha');
    expect(where.mukhiCount).toBe(5);
    expect(where.origin).toBe('Nepal');
  });

  it("leaves the filter out when it is not sent", async () => {
    await request(app).get('/api/v1/products').expect(200);
    expect(whereOf().material).toBeUndefined();
  });
});
