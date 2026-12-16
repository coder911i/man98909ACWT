const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H6.14 — per-product SEO an admin can tune.
 *
 * The site generates a title and description from the product itself. These fields
 * let an admin override that without a deploy, and an empty value must fall back to
 * the generated one rather than blanking the page's title.
 */

const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.Category.findUnique = jest.fn(async () => ({
    id: 'c1', name: 'Rudraksha', slug: 'rudraksha', isActive: true
  }));
  mockModels.Product.findUnique = jest.fn(async () => ({
    id: 'p1', name: 'Bead', price: '100.00', sku: 'S1', categoryId: 'c1'
  }));
  mockModels.Product.update = jest.fn(async ({ data }) => ({ id: 'p1', ...data }));
  mockModels.AuditLog.create = jest.fn(async () => ({}));
});

describe('product SEO fields (PRD H6.14)', () => {
  it('stores a meta title and description', async () => {
    const res = await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({
        metaTitle: '5 Mukhi Rudraksha — Original Nepali',
        metaDescription: 'Lab certified 5 Mukhi Rudraksha with certificate.',
        metaKeywords: 'rudraksha, 5 mukhi, nepal'
      });

    expect([200, 201]).toContain(res.status);
    const data = mockModels.Product.update.mock.calls[0][0].data;
    expect(data.metaTitle).toMatch(/5 Mukhi Rudraksha/);
    expect(data.metaDescription).toMatch(/certified/);
  });

  it('truncates to what a search result actually shows', async () => {
    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ metaTitle: 'x'.repeat(200), metaDescription: 'y'.repeat(400) });

    const data = mockModels.Product.update.mock.calls[0][0].data;
    expect(data.metaTitle.length).toBe(70);
    expect(data.metaDescription.length).toBe(160);
  });

  it('an empty value clears the override instead of blanking the title', async () => {
    await request(app)
      .put('/api/v1/products/p1')
      .set(asAdmin())
      .send({ metaTitle: '', metaDescription: '   ' });

    const data = mockModels.Product.update.mock.calls[0][0].data;
    // null means "use the generated value", which is the safe default.
    expect(data.metaTitle).toBeNull();
    expect(data.metaDescription).toBeNull();
  });

  it('refuses a non-admin', async () => {
    const customer = { id: 'u1', email: 'c@example.com', name: 'C', phone: null, role: 'USER' };
    mockModels.User.findUnique = async () => customer;

    await request(app)
      .put('/api/v1/products/p1')
      .set({ Authorization: `Bearer ${signAccessToken(customer)}` })
      .send({ metaTitle: 'Hijacked' })
      .expect(403);
  });
});
