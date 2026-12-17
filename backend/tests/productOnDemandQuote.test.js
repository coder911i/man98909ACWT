const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H2 — the Product-on-Demand quote and approval flow.
 *
 * A request is not a sale until a human has priced it, and the customer's answer
 * is what turns a quote into work. These tests pin that order.
 */

const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const user = { id: 'usr-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, user].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

const submission = (over = {}) => ({
  id: 's1',
  ref: 'POD-1',
  status: 'pending',
  quoteAmount: null,
  customerDecision: null,
  orderId: null,
  ...over
});

beforeEach(() => {
  mockModels.__reset();
  mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () => submission());
  mockModels.ProductOnDemandSubmission.update = jest.fn(async ({ data }) => ({ id: 's1', ...data }));
});

describe('admin quoting (PRD H2)', () => {
  it('records the price, the timeline and who quoted', async () => {
    const res = await request(app)
      .post('/api/v1/product-on-demand/admin/s1/quote')
      .set(as(admin))
      .send({ quoteAmount: 4500, quoteTimeline: '2-3 weeks', quoteNote: 'Nepali bead' });

    expect([200, 201]).toContain(res.status);
    const data = mockModels.ProductOnDemandSubmission.update.mock.calls[0][0].data;
    expect(data.quoteAmount).toBe(4500);
    expect(data.quoteTimeline).toBe('2-3 weeks');
    expect(data.quotedBy).toBe(admin.id);
    expect(data.quotedAt).toBeInstanceOf(Date);
    expect(data.status).toBe('quoted');
  });

  it('refuses a quote with no price', async () => {
    for (const quoteAmount of [0, -100, 'free', undefined]) {
      const res = await request(app)
        .post('/api/v1/product-on-demand/admin/s1/quote')
        .set(as(admin))
        .send({ quoteAmount, quoteTimeline: '2 weeks' });
      expect(res.status).toBe(400);
    }
    expect(mockModels.ProductOnDemandSubmission.update).not.toHaveBeenCalled();
  });

  it('refuses a quote with no timeline', async () => {
    const res = await request(app)
      .post('/api/v1/product-on-demand/admin/s1/quote')
      .set(as(admin))
      .send({ quoteAmount: 1000 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/timeline/i);
  });

  it('refuses to re-quote a request the customer already answered', async () => {
    mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () =>
      submission({ customerDecision: 'accepted' })
    );

    const res = await request(app)
      .post('/api/v1/product-on-demand/admin/s1/quote')
      .set(as(admin))
      .send({ quoteAmount: 2000, quoteTimeline: '1 week' });

    expect(res.status).toBe(409);
  });

  it('refuses a non-admin', async () => {
    await request(app)
      .post('/api/v1/product-on-demand/admin/s1/quote')
      .set(as(user))
      .send({ quoteAmount: 1000, quoteTimeline: '1 week' })
      .expect(403);
  });
});

describe('customer decision (PRD H2)', () => {
  it('accepts a quote', async () => {
    mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () =>
      submission({ quoteAmount: '4500.00', status: 'quoted' })
    );

    const res = await request(app)
      .post('/api/v1/product-on-demand/s1/decision')
      .set(as(user))
      .send({ decision: 'accepted' });

    expect([200, 201]).toContain(res.status);
    const data = mockModels.ProductOnDemandSubmission.update.mock.calls[0][0].data;
    expect(data.customerDecision).toBe('accepted');
    expect(data.status).toBe('accepted');
  });

  it('declines with a reason, and keeps the reason', async () => {
    mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () =>
      submission({ quoteAmount: '4500.00', status: 'quoted' })
    );

    const res = await request(app)
      .post('/api/v1/product-on-demand/s1/decision')
      .set(as(user))
      .send({ decision: 'declined', reason: 'Too expensive' });

    expect([200, 201]).toContain(res.status);
    const data = mockModels.ProductOnDemandSubmission.update.mock.calls[0][0].data;
    expect(data.customerDecision).toBe('declined');
    expect(data.declineReason).toBe('Too expensive');
  });

  it('refuses a decision before there is a quote to decide on', async () => {
    const res = await request(app)
      .post('/api/v1/product-on-demand/s1/decision')
      .set(as(user))
      .send({ decision: 'accepted' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not been quoted/i);
  });

  it('refuses a second answer', async () => {
    mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () =>
      submission({ quoteAmount: '4500.00', customerDecision: 'accepted' })
    );

    const res = await request(app)
      .post('/api/v1/product-on-demand/s1/decision')
      .set(as(user))
      .send({ decision: 'declined' });

    expect(res.status).toBe(409);
  });

  it('refuses an unknown decision', async () => {
    mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () =>
      submission({ quoteAmount: '4500.00' })
    );

    const res = await request(app)
      .post('/api/v1/product-on-demand/s1/decision')
      .set(as(user))
      .send({ decision: 'maybe' });

    expect(res.status).toBe(400);
  });
});

describe('production notes (PRD H2)', () => {
  it('carries the notes onto the order', async () => {
    const res = await request(app)
      .put('/api/v1/product-on-demand/admin/s1/production-notes')
      .set(as(admin))
      .send({ productionNotes: '8mm bead, gold thread', orderId: 'o-1' });

    expect([200, 201]).toContain(res.status);
    const data = mockModels.ProductOnDemandSubmission.update.mock.calls[0][0].data;
    expect(data.productionNotes).toMatch(/8mm bead/);
    expect(data.orderId).toBe('o-1');
  });

  it('keeps the existing order link when only notes are updated', async () => {
    mockModels.ProductOnDemandSubmission.findUnique = jest.fn(async () =>
      submission({ orderId: 'o-existing' })
    );

    await request(app)
      .put('/api/v1/product-on-demand/admin/s1/production-notes')
      .set(as(admin))
      .send({ productionNotes: 'Handle with care' });

    const data = mockModels.ProductOnDemandSubmission.update.mock.calls[0][0].data;
    expect(data.orderId).toBe('o-existing');
  });
});
