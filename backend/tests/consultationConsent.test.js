const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H8.6 / DPDP — recorded consent for consultation birth details.
 *
 * Submitting a form is not the same as agreeing to your birth details being
 * processed. The tick is required, and the timestamp is stored with the booking
 * so the consent travels with the data it covers.
 */

const user = { id: 'USER-1', email: 'c@example.com', name: 'Customer', phone: '9876543210', role: 'USER' };
const asUser = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return { Authorization: `Bearer ${signAccessToken(user)}` };
};

beforeEach(() => {
  mockModels.__reset();
  mockModels.ConsultationService.findFirst = jest.fn(async () => ({
    id: 's1', title: 'Astrology', category: 'astrology', isActive: true, price: '999.00'
  }));
  mockModels.ConsultationBooking.create = jest.fn(async ({ data }) => ({ id: 'b1', ...data }));
});

describe('consultation consent (PRD H8.6)', () => {
  it('refuses a booking with no consent, and says why', async () => {
    const res = await request(app)
      .post('/api/v1/consultations/bookings')
      .set(asUser())
      .send({ serviceId: 's1', consultantId: 'c1', slotStart: new Date(Date.now() + 86400000).toISOString() });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/agree/i);
    // Nothing was written.
    expect(mockModels.ConsultationBooking.create).not.toHaveBeenCalled();
  });

  it('refuses consent that is not an explicit true', async () => {
    // "yes", 1 and "true" are not consent; only a real boolean is.
    for (const value of ['yes', 1, 'true', {}]) {
      const res = await request(app)
        .post('/api/v1/consultations/bookings')
        .set(asUser())
        .send({
          serviceId: 's1',
          consultantId: 'c1',
          slotStart: new Date(Date.now() + 86400000).toISOString(),
          consent: value
        });
      expect(res.status).toBe(400);
    }
    expect(mockModels.ConsultationBooking.create).not.toHaveBeenCalled();
  });

  it('applies the consent rule to guests too', async () => {
    // The route is optionalAuth: guests may book. What must not change is that
    // consent is required either way.
    const res = await request(app)
      .post('/api/v1/consultations/bookings')
      .send({ serviceId: 's1', consultantId: 'c1', slotStart: new Date().toISOString() });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/agree/i);
  });
});
