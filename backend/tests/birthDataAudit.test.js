const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H9.8 — access logging for birth details.
 *
 * A date, a time and a place of birth together identify a person far more
 * precisely than a name. Every admin read must leave a record, so "who looked at
 * whose chart" has an answer.
 */

const admin = { id: 'admin-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.AuditLog.create = jest.fn(async () => ({}));
});

describe('birth data access logging (PRD H9.8)', () => {
  it('records a BIRTH_DATA_READ when an admin lists bookings', async () => {
    mockModels.ConsultationBooking.count = jest.fn(async () => 1);
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [
      {
        id: 'b1',
        ref: 'CONS-1',
        dateOfBirth: '1990-01-01',
        timeOfBirth: '10:30',
        placeOfBirth: 'Jaipur',
        service: { title: 'Astrology', category: 'astrology' },
        consultant: { name: 'X' }
      }
    ]);

    await request(app).get('/api/v1/consultations/admin/bookings').set(asAdmin()).expect(200);

    expect(mockModels.AuditLog.create).toHaveBeenCalled();
    const logged = mockModels.AuditLog.create.mock.calls[0][0].data;
    expect(logged.action).toBe('BIRTH_DATA_READ');
    expect(logged.actorId).toBe(admin.id);
    expect(JSON.parse(logged.detail)).toMatchObject({ scope: 'admin-list', count: 1 });
  });

  it('does not log a read when the list is empty', async () => {
    mockModels.ConsultationBooking.count = jest.fn(async () => 0);
    mockModels.ConsultationBooking.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/consultations/admin/bookings').set(asAdmin()).expect(200);

    // Nothing was read, so there is nothing to record.
    expect(mockModels.AuditLog.create).not.toHaveBeenCalled();
  });

  it('still returns the bookings when the audit write fails', async () => {
    mockModels.ConsultationBooking.count = jest.fn(async () => 1);
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [
      { id: 'b1', dateOfBirth: '1990-01-01', timeOfBirth: '10:30', placeOfBirth: 'Jaipur', service: null, consultant: null }
    ]);
    mockModels.AuditLog.create = jest.fn(async () => {
      throw new Error('audit table is down');
    });

    // An audit failure must not deny an admin the record they legitimately need.
    const res = await request(app).get('/api/v1/consultations/admin/bookings').set(asAdmin());
    expect(res.status).toBe(200);
    expect(res.body.data.bookings).toHaveLength(1);
  });

  it('refuses a non-admin', async () => {
    const customer = { id: 'u1', email: 'c@example.com', name: 'C', phone: null, role: 'USER' };
    mockModels.User.findUnique = async () => customer;

    await request(app)
      .get('/api/v1/consultations/admin/bookings')
      .set({ Authorization: `Bearer ${signAccessToken(customer)}` })
      .expect(403);
  });
});
