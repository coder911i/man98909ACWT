const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const { normaliseFaqs } = require('../src/controllers/productFaq.controller');

const token = (role) => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const admin = () => ({ Authorization: `Bearer ${token('ADMIN')}` });

const PRODUCT_ID = '3f2a9b1c-1111-4222-8333-444455556666';
const visible = { id: PRODUCT_ID, slug: '5-mukhi', category: { isActive: true }, subcategory: null };
const hidden = { ...visible, category: { isActive: false } };

let stored; // the FAQ rows the fake database currently holds, for the product above

beforeEach(() => {
  stored = [];
  mockModels.Product.findUnique = jest.fn(async ({ where }) =>
    where.id === PRODUCT_ID || where.slug === '5-mukhi' ? { ...visible } : null
  );
  mockModels.ProductFaq.findMany = jest.fn(async () => stored.map(({ id, question, answer }) => ({ id, question, answer })));
  mockModels.ProductFaq.deleteMany = jest.fn(async () => {
    stored = [];
    return { count: 0 };
  });
  mockModels.ProductFaq.createMany = jest.fn(async ({ data }) => {
    stored = data.map((d, i) => ({ id: `f${i}`, ...d }));
    return { count: data.length };
  });
});

describe('FAQ validation', () => {
  it('keeps the order, trims text and drops completely blank rows', () => {
    const { items, error } = normaliseFaqs([
      { question: '  Is it original?  ', answer: ' Yes. ' },
      { question: '', answer: '   ' },
      {},
      { question: 'How to wear?', answer: 'Daily.' }
    ]);
    expect(error).toBeUndefined();
    expect(items).toEqual([
      { question: 'Is it original?', answer: 'Yes.' },
      { question: 'How to wear?', answer: 'Daily.' }
    ]);
  });

  it('accepts an empty list (removes every FAQ)', () => {
    expect(normaliseFaqs([]).items).toEqual([]);
  });

  it('rejects what is not a list of question/answer objects', () => {
    [undefined, null, 'text', 5, {}].forEach((v) => expect(normaliseFaqs(v).error).toMatch(/list/));
    expect(normaliseFaqs(['x']).error).toMatch(/FAQ 1 must be an object/);
    expect(normaliseFaqs([null]).error).toMatch(/FAQ 1 must be an object/);
    expect(normaliseFaqs([[1]]).error).toMatch(/FAQ 1 must be an object/);
  });

  it('rejects a row with only a question or only an answer, naming the row', () => {
    expect(normaliseFaqs([{ question: 'Q', answer: 'A' }, { question: 'Only q' }]).error).toBe('FAQ 2 is missing its answer');
    expect(normaliseFaqs([{ answer: 'Only a' }]).error).toBe('FAQ 1 is missing its question');
  });

  it('enforces the length and count limits', () => {
    expect(normaliseFaqs([{ question: 'q'.repeat(301), answer: 'a' }]).error).toMatch(/at most 300/);
    expect(normaliseFaqs([{ question: 'q'.repeat(300), answer: 'a'.repeat(5000) }]).error).toBeUndefined();
    expect(normaliseFaqs([{ question: 'q', answer: 'a'.repeat(5001) }]).error).toMatch(/at most 5000/);
    const many = Array.from({ length: 51 }, (_, i) => ({ question: `q${i}`, answer: 'a' }));
    expect(normaliseFaqs(many).error).toMatch(/at most 50/);
    expect(normaliseFaqs(many.slice(0, 50)).items).toHaveLength(50);
  });

  it('does not treat 0 or false as blank text', () => {
    expect(normaliseFaqs([{ question: 0, answer: false }]).items).toEqual([{ question: '0', answer: 'false' }]);
  });
});

describe('GET /products/:productId/faqs', () => {
  it('is public, works by id or by slug, and returns the list in order', async () => {
    stored = [
      { id: 'a', question: 'Q1', answer: 'A1' },
      { id: 'b', question: 'Q2', answer: 'A2' }
    ];
    const byId = await request(app).get(`/api/v1/products/${PRODUCT_ID}/faqs`).expect(200);
    expect(byId.body.data).toEqual(stored);
    await request(app).get('/api/v1/products/5-mukhi/faqs').expect(200);
    expect(mockModels.ProductFaq.findMany.mock.calls[0][0]).toMatchObject({ where: { productId: PRODUCT_ID }, orderBy: { displayOrder: 'asc' } });
  });

  it('is an empty list for a product with no FAQs, and 404 for an unknown product', async () => {
    const res = await request(app).get(`/api/v1/products/${PRODUCT_ID}/faqs`).expect(200);
    expect(res.body.data).toEqual([]);
    await request(app).get('/api/v1/products/nope/faqs').expect(404);
  });

  it('hides the FAQs of a hidden product from the public, but not from an admin', async () => {
    mockModels.Product.findUnique = jest.fn(async () => ({ ...hidden }));
    await request(app).get(`/api/v1/products/${PRODUCT_ID}/faqs`).expect(404);
    await request(app).get(`/api/v1/products/${PRODUCT_ID}/faqs`).set(admin()).expect(200);
  });
});

describe('PUT /products/:productId/faqs', () => {
  const put = (body, headers = admin(), id = PRODUCT_ID) => request(app).put(`/api/v1/products/${id}/faqs`).set(headers).send(body);

  it('is admin-only', async () => {
    await request(app).put(`/api/v1/products/${PRODUCT_ID}/faqs`).send({ faqs: [] }).expect(401);
    await put({ faqs: [] }, { Authorization: `Bearer ${token('USER')}` }).expect(403);
    expect(mockModels.ProductFaq.deleteMany).not.toHaveBeenCalled();
  });

  it('replaces the list: old rows removed, new rows saved with their position', async () => {
    stored = [{ id: 'old', question: 'Old', answer: 'Old', productId: PRODUCT_ID, displayOrder: 0 }];
    const res = await put({
      faqs: [
        { question: 'Is it original?', answer: 'Yes, lab certified.' },
        { question: 'Which day to wear?', answer: 'Monday.' }
      ]
    }).expect(200);

    expect(mockModels.ProductFaq.deleteMany).toHaveBeenCalledWith({ where: { productId: PRODUCT_ID } });
    expect(mockModels.ProductFaq.createMany).toHaveBeenCalledWith({
      data: [
        { productId: PRODUCT_ID, question: 'Is it original?', answer: 'Yes, lab certified.', displayOrder: 0 },
        { productId: PRODUCT_ID, question: 'Which day to wear?', answer: 'Monday.', displayOrder: 1 }
      ]
    });
    expect(res.body.data.map((f) => f.question)).toEqual(['Is it original?', 'Which day to wear?']);
  });

  it('removes every FAQ when sent an empty list, without inserting anything', async () => {
    stored = [{ id: 'old', question: 'Old', answer: 'Old' }];
    const res = await put({ faqs: [] }).expect(200);
    expect(mockModels.ProductFaq.deleteMany).toHaveBeenCalled();
    expect(mockModels.ProductFaq.createMany).not.toHaveBeenCalled();
    expect(res.body.data).toEqual([]);
  });

  it('works by slug too', async () => {
    await put({ faqs: [{ question: 'Q', answer: 'A' }] }, admin(), '5-mukhi').expect(200);
    expect(mockModels.ProductFaq.createMany.mock.calls[0][0].data[0].productId).toBe(PRODUCT_ID);
  });

  it('rejects bad input with 400 and leaves the existing FAQs alone', async () => {
    stored = [{ id: 'keep', question: 'Keep', answer: 'Keep' }];
    await put({}).expect(400);
    await put({ faqs: 'nope' }).expect(400);
    const missing = await put({ faqs: [{ question: 'Q' }] }).expect(400);
    expect(missing.body.message).toBe('FAQ 1 is missing its answer');
    expect(mockModels.ProductFaq.deleteMany).not.toHaveBeenCalled();
    expect(stored).toHaveLength(1);
  });

  it('404s for an unknown product', async () => {
    await put({ faqs: [] }, admin(), 'nope').expect(404);
    expect(mockModels.ProductFaq.deleteMany).not.toHaveBeenCalled();
  });

  it('keeps the old list if saving the new one fails halfway', async () => {
    // the delete and the insert are one transaction: if the insert fails, nothing may have been applied
    const original = [{ id: 'keep', question: 'Keep', answer: 'Keep' }];
    stored = [...original];
    const realTransaction = mockModels.prisma.$transaction;
    mockModels.prisma.$transaction = jest.fn(async () => {
      throw new Error('insert failed'); // neither operation is applied by a real rolled-back transaction
    });
    mockModels.ProductFaq.deleteMany = jest.fn(() => ({ __pending: true })); // lazy, like a real Prisma operation
    mockModels.ProductFaq.createMany = jest.fn(() => ({ __pending: true }));
    await put({ faqs: [{ question: 'Q', answer: 'A' }] }).expect(500);
    expect(mockModels.prisma.$transaction.mock.calls[0][0]).toHaveLength(2); // both operations went through ONE transaction
    expect(stored).toEqual(original);
    mockModels.prisma.$transaction = realTransaction;
  });
});

describe('GET /products/:id includes the product\'s own FAQs', () => {
  it('asks for the FAQs in order, with only the fields the storefront needs', async () => {
    mockModels.Product.findUnique = jest.fn(async () => ({ ...visible, name: 'P', images: [], optionGroups: [], faqs: [{ id: 'a', question: 'Q', answer: 'A' }] }));
    mockModels.Review.aggregate = jest.fn(async () => ({ _avg: { rating: null }, _count: 0 }));
    const res = await request(app).get(`/api/v1/products/${PRODUCT_ID}`).expect(200);
    expect(mockModels.Product.findUnique.mock.calls[0][0].include.faqs).toEqual({
      orderBy: { displayOrder: 'asc' },
      select: { id: true, question: true, answer: true }
    });
    expect(res.body.data.faqs).toEqual([{ id: 'a', question: 'Q', answer: 'A' }]);
  });
});
