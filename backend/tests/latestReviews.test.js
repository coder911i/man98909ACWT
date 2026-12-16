const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');

const row = (overrides = {}) => ({
  id: 'r1',
  rating: 5,
  comment: 'Exactly as described.',
  createdAt: new Date('2026-12-10T10:00:00Z'),
  product: { name: '5 Mukhi Rudraksha', slug: '5-mukhi' },
  user: { name: 'Asha Sharma' },
  ...overrides
});

describe("latest reviews (public)", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.Review.findMany = async () => [row()];
  });

  it("needs no login — it is the homepage feed", async () => {
    await request(app).get('/api/v1/reviews/latest').expect(200);
  });

  it("returns only a first name, never the full one", async () => {
    const res = await request(app).get('/api/v1/reviews/latest').expect(200);

    expect(res.body.data.items[0].authorName).toBe('Asha');
    expect(JSON.stringify(res.body)).not.toContain('Sharma');
  });

  it("caps the limit and defaults to six", async () => {
    mockModels.Review.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/reviews/latest').expect(200);
    expect(mockModels.Review.findMany.mock.calls[0][0].take).toBe(6);

    await request(app).get('/api/v1/reviews/latest?limit=500').expect(200);
    expect(mockModels.Review.findMany.mock.calls[1][0].take).toBe(24);
  });

  it("orders newest first with a stable tiebreaker", async () => {
    mockModels.Review.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/reviews/latest').expect(200);
    expect(mockModels.Review.findMany.mock.calls[0][0].orderBy).toEqual([
      { createdAt: 'desc' },
      { id: 'desc' }
    ]);
  });

  it("falls back to a neutral name when the reviewer has none", async () => {
    mockModels.Review.findMany = async () => [row({ user: null })];

    const res = await request(app).get('/api/v1/reviews/latest').expect(200);
    expect(res.body.data.items[0].authorName).toBe('Customer');
  });

  it("is still separate from the admin-only list", async () => {
    await request(app).get('/api/v1/reviews').expect(401);
  });
});
