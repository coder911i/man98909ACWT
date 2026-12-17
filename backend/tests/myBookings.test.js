const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };

const tokenFor = () => {
  mockModels.User.findUnique = async ({ where }) => (where.id === customer.id ? customer : null);
  return signAccessToken(customer);
};
const asCustomer = () => ({ Authorization: `Bearer ${tokenFor()}` });

const inDays = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const booking = (id, daysFromNow) => ({
  id,
  ref: `REF-${id}`,
  slotStart: inDays(daysFromNow),
  slotEnd: inDays(daysFromNow),
  status: daysFromNow > 0 ? 'paid' : 'completed',
  consultant: { id: 'c1', name: 'Astrologer' },
  service: { id: 's1', title: 'Kundli reading' }
});

describe("my consultation bookings", () => {
  beforeEach(() => mockModels.__reset());

  it("requires login", async () => {
    await request(app).get('/api/v1/consultations/bookings/my').expect(401);
  });

  it("splits upcoming from past, upcoming soonest first", async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [
      booking('b3', 10),
      booking('b1', 2),
      booking('b2', -5)
    ]);

    const res = await request(app)
      .get('/api/v1/consultations/bookings/my')
      .set(asCustomer())
      .expect(200);

    const { upcoming, past } = res.body.data;
    expect(upcoming.map((b) => b.id)).toEqual(['b1', 'b3']);
    expect(past.map((b) => b.id)).toEqual(['b2']);
  });

  it("only ever queries the signed-in customer's bookings", async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => []);

    await request(app).get('/api/v1/consultations/bookings/my').set(asCustomer()).expect(200);

    const { where } = mockModels.ConsultationBooking.findMany.mock.calls[0][0];
    expect(where).toEqual({ userId: 'user-1' });
  });

  it("returns empty lists rather than failing for a new customer", async () => {
    mockModels.ConsultationBooking.findMany = async () => [];

    const res = await request(app)
      .get('/api/v1/consultations/bookings/my')
      .set(asCustomer())
      .expect(200);

    expect(res.body.data.upcoming).toEqual([]);
    expect(res.body.data.past).toEqual([]);
  });

  it("does not let the literal 'my' be read as a booking id", async () => {
    // The route must be declared before '/bookings/:id' — otherwise this would
    // fall through to getBooking with id="my".
    mockModels.ConsultationBooking.findMany = async () => [];

    await request(app).get('/api/v1/consultations/bookings/my').set(asCustomer()).expect(200);
  });
});
