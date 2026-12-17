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

const entry = (overrides = {}) => ({
  id: 'f1',
  category: 'Shipping',
  question: 'How long does delivery take?',
  answer: 'We dispatch within 4 business days.',
  sortOrder: 0,
  isActive: true,
  createdAt: new Date('2026-12-01'),
  ...overrides,
});

describe("site FAQs", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.FaqEntry.findMany = jest.fn(async () => [entry()]);
    mockModels.FaqEntry.findUnique = async () => entry();
    mockModels.FaqEntry.create = jest.fn(async ({ data }) => ({ id: 'f2', ...data }));
    mockModels.FaqEntry.update = jest.fn(async ({ data }) => ({ ...entry(), ...data }));
    mockModels.FaqEntry.delete = jest.fn(async () => ({}));
  });

  it("serves active FAQs grouped by category", async () => {
    const res = await request(app).get('/api/v1/faqs').expect(200);

    expect(res.body.data.faqs.Shipping).toHaveLength(1);
    expect(res.body.data.faqs.Shipping[0].question).toBe("How long does delivery take?");
  });

  it("only asks for active entries", async () => {
    await request(app).get('/api/v1/faqs').expect(200);
    expect(mockModels.FaqEntry.findMany.mock.calls[0][0].where).toEqual({ isActive: true });
  });

  it("keeps the admin list behind the admin role", async () => {
    await request(app).get('/api/v1/faqs/admin').expect(401);
    await request(app)
      .get('/api/v1/faqs/admin')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("creates a FAQ", async () => {
    const res = await request(app)
      .post('/api/v1/faqs/admin')
      .set(asAdmin())
      .send({ category: 'Returns', question: 'Can I return it?', answer: 'Within 7 days.' })
      .expect(201);

    expect(res.body.data.entry.question).toBe('Can I return it?');
  });

  it("refuses a FAQ missing any of its three parts", async () => {
    for (const body of [
      { question: 'Q', answer: 'A' },
      { category: 'C', answer: 'A' },
      { category: 'C', question: 'Q' },
    ]) {
      await request(app).post('/api/v1/faqs/admin').set(asAdmin()).send(body).expect(400);
    }
  });

  it("hides a FAQ without deleting it", async () => {
    await request(app).put('/api/v1/faqs/admin/f1').set(asAdmin()).send({ isActive: false }).expect(200);

    expect(mockModels.FaqEntry.update.mock.calls[0][0].data.isActive).toBe(false);
  });

  it("refuses to blank an existing answer", async () => {
    await request(app).put('/api/v1/faqs/admin/f1').set(asAdmin()).send({ answer: '   ' }).expect(400);
    expect(mockModels.FaqEntry.update).not.toHaveBeenCalled();
  });

  it("404s on a FAQ that does not exist", async () => {
    mockModels.FaqEntry.findUnique = async () => null;

    await request(app).put('/api/v1/faqs/admin/nope').set(asAdmin()).send({ answer: 'x' }).expect(404);
    await request(app).delete('/api/v1/faqs/admin/nope').set(asAdmin()).expect(404);
  });

  it("deletes a FAQ", async () => {
    await request(app).delete('/api/v1/faqs/admin/f1').set(asAdmin()).expect(200);
    expect(mockModels.FaqEntry.delete).toHaveBeenCalled();
  });
});
