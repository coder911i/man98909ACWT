const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H7.8 — feedback after a consultation.
 *
 * Feedback is only accepted for a session that actually happened, only from the
 * person who booked it, and only once. An owner who could quietly edit ratings
 * would make the number meaningless.
 */

const user = { id: 'USER-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };
const other = { id: 'USER-2', email: 'o@example.com', name: 'O', phone: '9876543211', role: 'USER' };

const as = (who) => {
  mockModels.User.findUnique = async ({ where }) =>
    [user, other].find((u) => u.id === where.id) || null;
  return { Authorization: `Bearer ${signAccessToken(who)}` };
};

const booking = (over = {}) => ({
  id: 'b1',
  userId: user.id,
  status: 'completed',
  feedbackAt: null,
  ...over
});

beforeEach(() => {
  mockModels.__reset();
  mockModels.ConsultationBooking.findUnique = jest.fn(async () => booking());
  mockModels.ConsultationBooking.update = jest.fn(async ({ data }) => ({ id: 'b1', ...data }));
});

describe('consultation feedback (PRD H7.8)', () => {
  it('accepts feedback for a completed session', async () => {
    const res = await request(app)
      .post('/api/v1/consultations/bookings/b1/feedback')
      .set(as(user))
      .send({ rating: 5, feedback: 'Very helpful.' })
      .expect(201);

    expect(res.body.data.rating).toBe(5);
    expect(mockModels.ConsultationBooking.update).toHaveBeenCalled();
  });

  it('requires a login', async () => {
    await request(app)
      .post('/api/v1/consultations/bookings/b1/feedback')
      .send({ rating: 5 })
      .expect(401);
  });

  it('rejects a rating outside 1-5', async () => {
    for (const rating of [0, 6, -1, 'five', 2.5]) {
      const res = await request(app)
        .post('/api/v1/consultations/bookings/b1/feedback')
        .set(as(user))
        .send({ rating });
      expect(res.status).toBe(400);
    }
    expect(mockModels.ConsultationBooking.update).not.toHaveBeenCalled();
  });

  it('refuses feedback before the session has happened', async () => {
    mockModels.ConsultationBooking.findUnique = jest.fn(async () =>
      booking({ status: 'confirmed' })
    );

    const res = await request(app)
      .post('/api/v1/consultations/bookings/b1/feedback')
      .set(as(user))
      .send({ rating: 5 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/completed/i);
  });

  it('refuses a second rating', async () => {
    mockModels.ConsultationBooking.findUnique = jest.fn(async () =>
      booking({ feedbackAt: new Date().toISOString() })
    );

    const res = await request(app)
      .post('/api/v1/consultations/bookings/b1/feedback')
      .set(as(user))
      .send({ rating: 4 });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already/i);
  });

  it('refuses feedback on somebody else\'s consultation', async () => {
    const res = await request(app)
      .post('/api/v1/consultations/bookings/b1/feedback')
      .set(as(other))
      .send({ rating: 1 });

    expect(res.status).toBe(403);
  });

  it('answers 404 for a booking that does not exist', async () => {
    mockModels.ConsultationBooking.findUnique = jest.fn(async () => null);

    await request(app)
      .post('/api/v1/consultations/bookings/nope/feedback')
      .set(as(user))
      .send({ rating: 5 })
      .expect(404);
  });
});
