const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const valid = () => ({
  fullName: '  Asha Sharma ',
  dateOfBirth: '26/01/1990',
  timeOfBirth: '10:30 AM',
  placeOfBirth: 'Muzaffarnagar',
  currentCityState: 'Delhi, Delhi',
  whatsapp: '+91 98765 43210',
  email: 'Asha@Example.com',
  objective: 'Business and Entrepreneurship',
  consentData: true,
  consentPolicy: true,
  consentNoGuarantee: true
});

const token = (role) => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};

describe('mobile number customization requests', () => {
  let saved;
  beforeEach(() => {
    saved = null;
    mockModels.MobileNumberRequest.create = jest.fn(async ({ data }) => {
      saved = { id: 'r1', createdAt: new Date(), ...data };
      return saved;
    });
  });

  const post = (body) => request(app).post('/api/v1/mobile-number-requests').send(body);

  it('saves the form, normalises it and returns an order reference', async () => {
    const res = await post(valid()).expect(201);
    expect(res.body.data.ref).toMatch(/^MN-\d{6}$/);
    expect(saved.fullName).toBe('Asha Sharma');
    expect(saved.whatsapp).toBe('9876543210');
    expect(saved.email).toBe('asha@example.com');
    expect(saved.dateOfBirth.toISOString().slice(0, 10)).toBe('1990-01-26');
    expect(saved.objective).toBe('Business and Entrepreneurship');
    expect(saved.consentAt).toBeInstanceOf(Date);
    // the response must not echo personal details beyond what the customer needs
    expect(Object.keys(res.body.data).sort()).toEqual(['fullName', 'ref', 'whatsapp']);
  });

  it('accepts a two-digit year and the "Other" objective with a description', async () => {
    await post({ ...valid(), dateOfBirth: '26/01/90', objective: 'Other', objectiveOther: 'Foreign settlement' }).expect(201);
    expect(saved.dateOfBirth.toISOString().slice(0, 10)).toBe('1990-01-26');
    expect(saved.objectiveOther).toBe('Foreign settlement');
  });

  it.each([
    ['fullName', ''],
    ['dateOfBirth', '31/02/1990'],
    ['dateOfBirth', ''],
    ['timeOfBirth', ' '],
    ['placeOfBirth', ''],
    ['currentCityState', ''],
    ['whatsapp', '12345'],
    ['email', 'not-an-email'],
    ['objective', 'Win the lottery']
  ])('rejects an invalid %s (%j)', async (field, value) => {
    await post({ ...valid(), [field]: value }).expect(400);
    expect(mockModels.MobileNumberRequest.create).not.toHaveBeenCalled();
  });

  it('needs a description when the objective is Other', async () => {
    await post({ ...valid(), objective: 'Other', objectiveOther: '' }).expect(400);
  });

  it.each(['consentData', 'consentPolicy', 'consentNoGuarantee'])('refuses the request without %s', async (key) => {
    await post({ ...valid(), [key]: false }).expect(400);
    await post({ ...valid(), [key]: 'true' }).expect(400);
    expect(mockModels.MobileNumberRequest.create).not.toHaveBeenCalled();
  });

  it('retries when the random reference clashes', async () => {
    let calls = 0;
    mockModels.MobileNumberRequest.create = jest.fn(async ({ data }) => {
      calls += 1;
      if (calls === 1) throw Object.assign(new Error('unique'), { code: 'P2002' });
      return { id: 'r2', createdAt: new Date(), ...data };
    });
    const res = await post(valid()).expect(201);
    expect(calls).toBe(2);
    expect(res.body.data.ref).toMatch(/^MN-/);
  });

  it('keeps the list and status editor admin-only', async () => {
    await request(app).get('/api/v1/mobile-number-requests').expect(401);
    await request(app).get('/api/v1/mobile-number-requests').set('Authorization', `Bearer ${token('USER')}`).expect(403);
    await request(app).patch('/api/v1/mobile-number-requests/r1').set('Authorization', `Bearer ${token('USER')}`).send({ status: 'paid' }).expect(403);
  });

  it('lets an admin move a request along and validates the status', async () => {
    const auth = { Authorization: `Bearer ${token('ADMIN')}` };
    mockModels.MobileNumberRequest.findUnique = jest.fn(async () => ({ id: 'r1', status: 'new' }));
    mockModels.MobileNumberRequest.update = jest.fn(async ({ data }) => ({ id: 'r1', ...data }));
    await request(app).patch('/api/v1/mobile-number-requests/r1').set(auth).send({ status: 'bogus' }).expect(400);
    await request(app).patch('/api/v1/mobile-number-requests/r1').set(auth).send({}).expect(400);
    const res = await request(app)
      .patch('/api/v1/mobile-number-requests/r1')
      .set(auth)
      .send({ status: 'payment_received', adminNote: ' paid by UPI ' })
      .expect(200);
    expect(res.body.data.status).toBe('payment_received');
    expect(mockModels.MobileNumberRequest.update.mock.calls[0][0].data.adminNote).toBe('paid by UPI');
  });
});
