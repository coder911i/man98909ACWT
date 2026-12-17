const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };
const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, customer].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};
const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

const booking = (overrides = {}) => ({
  ref: 'CONS-1001',
  service: { title: 'Kundli Reading' },
  consultant: { name: 'Pt. Sharma' },
  customerName: 'Asha Sharma',
  customerEmail: 'asha@example.com',
  slotStart: new Date('2026-12-20T10:00:00Z'),
  durationMinutes: 30,
  amount: 1500,
  status: 'paid',
  createdAt: new Date('2026-12-10T10:00:00Z'),
  ...overrides
});

describe("consultations CSV export", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.ConsultationBooking.findMany = async () => [booking()];
    mockModels.AuditLog.create = jest.fn(async ({ data }) => ({ id: 'a1', ...data }));
  });

  it("is admin only", async () => {
    await request(app).get('/api/v1/consultations/admin/bookings/export').expect(401);
    await request(app)
      .get('/api/v1/consultations/admin/bookings/export')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .expect(403);
  });

  it("returns the bookings report", async () => {
    const res = await request(app)
      .get('/api/v1/consultations/admin/bookings/export')
      .set(asAdmin())
      .expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('filename="consultations.csv"');

    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe(
      'Reference,Service,Consultant,Customer,Email,Slot,Duration (min),Amount,Status,Booked'
    );
    expect(lines[1]).toContain('CONS-1001,Kundli Reading,Pt. Sharma,Asha Sharma,asha@example.com');
  });

  it("neutralises a customer name that starts with a formula", async () => {
    mockModels.ConsultationBooking.findMany = async () => [booking({ customerName: '=cmd' })];

    const res = await request(app)
      .get('/api/v1/consultations/admin/bookings/export')
      .set(asAdmin())
      .expect(200);

    expect(res.text.trim().split('\n')[1]).toContain("'=");
  });

  it("records the export in the audit trail", async () => {
    await request(app).get('/api/v1/consultations/admin/bookings/export').set(asAdmin()).expect(200);

    const { data } = mockModels.AuditLog.create.mock.calls[0][0];
    expect(data.action).toBe('consultations.export');
    expect(data.metadata.rowCount).toBe(1);
  });

  it("never caches a file full of customer data", async () => {
    const res = await request(app)
      .get('/api/v1/consultations/admin/bookings/export')
      .set(asAdmin())
      .expect(200);

    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});
