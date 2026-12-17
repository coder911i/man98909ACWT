const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H7.9 — a consultation the catalogue does not list.
 *
 * Forcing this into the booking table would mean inventing a service for it, so it
 * gets its own record and an admin decides whether and how to take it on.
 */

const admin = { id: 'adm-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const user = { id: 'usr-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, user].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

const validBody = {
  fullName: 'Customer',
  phone: '9876543210',
  email: 'c@example.com',
  topic: 'Muhurat for a housewarming',
  details: 'Looking for an auspicious date in March.',
  preferredDate: '2027-03-15',
  budget: '2000-5000'
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.ConsultationRequest.create = jest.fn(async ({ data }) => ({ id: 'r1', ...data }));
  mockModels.ConsultationRequest.findUnique = jest.fn(async () => ({
    id: 'r1', ref: 'CREQ-1', status: 'pending'
  }));
  mockModels.ConsultationRequest.update = jest.fn(async ({ data }) => ({ id: 'r1', ...data }));
  mockModels.ConsultationRequest.count = jest.fn(async () => 1);
  mockModels.ConsultationRequest.findMany = jest.fn(async () => []);
  mockModels.AuditLog.create = jest.fn(async () => ({}));
});

describe('submitting a custom request (PRD H7.9)', () => {
  it('accepts a complete request and gives back a reference', async () => {
    const res = await request(app)
      .post('/api/v1/consultations/requests')
      .send(validBody)
      .expect(201);

    expect(res.body.data.ref).toMatch(/^CREQ-/);
    expect(res.body.data.status).toBe('pending');
  });

  it('does not need a login — the request is the first contact', async () => {
    // No Authorization header above; that is the point.
    const res = await request(app).post('/api/v1/consultations/requests').send(validBody);
    expect(res.status).toBe(201);
  });

  it('requires a name', async () => {
    const res = await request(app)
      .post('/api/v1/consultations/requests')
      .send({ ...validBody, fullName: '   ' });
    expect(res.status).toBe(400);
  });

  it('requires a usable mobile number', async () => {
    for (const phone of ['', '12345', '5876543210', 'abcdefghij']) {
      const res = await request(app)
        .post('/api/v1/consultations/requests')
        .send({ ...validBody, phone });
      expect(res.status).toBe(400);
    }
    expect(mockModels.ConsultationRequest.create).not.toHaveBeenCalled();
  });

  it('requires a topic — "consultation" with no subject cannot be quoted', async () => {
    const res = await request(app)
      .post('/api/v1/consultations/requests')
      .send({ ...validBody, topic: '' });
    expect(res.status).toBe(400);
  });
});

describe('admin answering a request (PRD H7.9)', () => {
  it('accepts with a quote', async () => {
    const res = await request(app)
      .patch('/api/v1/consultations/requests/admin/r1')
      .set(as(admin))
      .send({ status: 'accepted', quotedAmount: 3500 })
      .expect(200);

    const data = mockModels.ConsultationRequest.update.mock.calls[0][0].data;
    expect(data.status).toBe('accepted');
    expect(data.quotedAmount).toBe(3500);
    expect(data.respondedBy).toBe(admin.id);
    expect(res.body.data.status).toBe('accepted');
  });

  it('refuses to accept without a price', async () => {
    const res = await request(app)
      .patch('/api/v1/consultations/requests/admin/r1')
      .set(as(admin))
      .send({ status: 'accepted' });

    expect(res.status).toBe(400);
    expect(mockModels.ConsultationRequest.update).not.toHaveBeenCalled();
  });

  it('declines with a note, and keeps the record', async () => {
    await request(app)
      .patch('/api/v1/consultations/requests/admin/r1')
      .set(as(admin))
      .send({ status: 'declined', adminNote: 'Outside what we offer' })
      .expect(200);

    const data = mockModels.ConsultationRequest.update.mock.calls[0][0].data;
    expect(data.status).toBe('declined');
    expect(data.adminNote).toMatch(/Outside/);
    // Declining is a normal outcome, so the row is not deleted.
    expect(mockModels.ConsultationRequest.update).toHaveBeenCalled();
  });

  it('refuses a second answer', async () => {
    mockModels.ConsultationRequest.findUnique = jest.fn(async () => ({
      id: 'r1', status: 'accepted'
    }));

    const res = await request(app)
      .patch('/api/v1/consultations/requests/admin/r1')
      .set(as(admin))
      .send({ status: 'declined' });

    expect(res.status).toBe(409);
  });

  it('refuses an unknown status', async () => {
    const res = await request(app)
      .patch('/api/v1/consultations/requests/admin/r1')
      .set(as(admin))
      .send({ status: 'maybe' });
    expect(res.status).toBe(400);
  });

  it('refuses a customer', async () => {
    await request(app)
      .patch('/api/v1/consultations/requests/admin/r1')
      .set(as(user))
      .send({ status: 'accepted', quotedAmount: 100 })
      .expect(403);
  });
});
