const request = require('supertest');
const app = require('../server');
const config = require('../src/config/env');
const mockModels = require('./helpers/mockModels');
const { resolveCouponDiscount } = require('../src/services/coupon.service');
const { extractCookie } = require('./helpers/cookies');

// The mobile OTP step is switched OFF by default (PHONE_OTP_REQUIRED unset): customers sign in with
// email + password only. The OTP-ON behaviour itself is covered by otp.test.js and auth.test.js,
// which switch it on; here the flag is also flipped at runtime to prove it is one switch.

const PASSWORD = 'CorrectPassword123!';
let n = 0;
const email = () => `sw_${Date.now()}_${++n}@example.com`;
const phone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

const signup = (overrides = {}) =>
  request(app).post('/api/v1/auth/signup').send({ email: email(), password: PASSWORD, name: 'Test', phone: phone(), ...overrides });
const login = (e, password = PASSWORD) => request(app).post('/api/v1/auth/login').send({ email: e, password });

let original;
beforeAll(() => {
  original = config.PHONE_OTP_REQUIRED;
});
afterAll(() => {
  config.PHONE_OTP_REQUIRED = original;
});
beforeEach(() => {
  mockModels.__reset();
  config.PHONE_OTP_REQUIRED = false;
});

describe('OTP switched off (the default)', () => {
  it('is off unless PHONE_OTP_REQUIRED=true is set', () => {
    expect(original).toBe(false);
  });

  it('tells the storefront, through a public endpoint', async () => {
    const res = await request(app).get('/api/v1/auth/config').expect(200);
    expect(res.body.data).toEqual({ phoneOtpRequired: false });
  });

  it('sign-up signs the customer straight in: a token and a session cookie, no challenge', async () => {
    const res = await signup();
    expect(res.status).toBe(201);
    expect(res.body.data.requiresPhoneVerification).toBeUndefined();
    expect(res.body.data.challengeToken).toBeUndefined();
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ role: 'USER', phoneVerified: false });
    expect(res.body.data.user.password).toBeUndefined();
    expect(extractCookie(res, 'refresh_token')).toEqual(expect.stringContaining('refresh_token='));

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${res.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(res.body.data.user.email);
  });

  it('sign-up still needs a valid mobile number and rejects a duplicate email', async () => {
    expect((await signup({ phone: undefined })).status).toBe(400);
    expect((await signup({ phone: '12345' })).status).toBe(400);
    const e = email();
    expect((await signup({ email: e })).status).toBe(201);
    expect((await signup({ email: e })).status).toBe(400);
  });

  it('the number is stored as given, unverified, for delivery updates', async () => {
    const p = phone();
    const e = email();
    await signup({ email: e, phone: p });
    const stored = mockModels.__getUsers().find((u) => u.email === e);
    expect(stored.phone).toBe(`+91${p}`);
    expect(stored.phoneVerified).toBeFalsy();
  });

  it('login works for a customer who never verified their phone', async () => {
    const e = email();
    await signup({ email: e });
    const res = await login(e);
    expect(res.status).toBe(200);
    expect(res.body.data.requiresPhoneVerification).toBeUndefined();
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('passwords are still checked, with the same generic error', async () => {
    const e = email();
    await signup({ email: e });
    const wrong = await login(e, 'WrongPassword!');
    const nobody = await login(email(), 'WrongPassword!');
    expect(wrong.status).toBe(401);
    expect(nobody.status).toBe(401);
    expect(wrong.body.message).toBe(nobody.body.message);
  });

  it('admin login is unchanged', async () => {
    const e = email();
    await signup({ email: e });
    mockModels.__getUsers().find((u) => u.email === e).role = 'ADMIN';
    const res = await login(e);
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('ADMIN');
  });

  it('the OTP endpoints answer "off" and send nothing, even with a challenge token', async () => {
    config.PHONE_OTP_REQUIRED = true; // get a real challenge token...
    const created = await signup();
    const challengeToken = created.body.data.challengeToken;
    expect(challengeToken).toEqual(expect.any(String));

    config.PHONE_OTP_REQUIRED = false; // ...then switch off
    const sent = await request(app).post('/api/v1/auth/otp/send').send({ challengeToken });
    const verified = await request(app).post('/api/v1/auth/otp/verify').send({ challengeToken, code: '123456' });
    expect(sent.status).toBe(404);
    expect(verified.status).toBe(404);
    expect(sent.body.message).toMatch(/switched off/);
    expect(sent.body.data).toBeUndefined();
  });

  describe('login-reward coupons', () => {
    const coupon = {
      id: 'c1',
      code: 'LOGIN5',
      isActive: true,
      expiresAt: null,
      isSingleUse: false,
      usedCount: 0,
      minOrderAmount: 0,
      applicability: 'all',
      discountType: 'percentage',
      discountValue: 5,
      maxDiscountAmount: null,
      requiresLogin: true,
      categories: [],
      products: []
    };
    const client = { coupon: { findUnique: async () => coupon } };
    const items = [{ productId: 'p', categoryId: 'cat', lineTotal: 1000 }];
    const unverified = { user: { id: 'u', phoneVerified: false } };

    it('work for a signed-in customer who has not verified a phone', async () => {
      const res = await resolveCouponDiscount(client, 'LOGIN5', items, unverified);
      expect(res.discountAmount).toBe(50);
    });

    it('still need a signed-in customer', async () => {
      await expect(resolveCouponDiscount(client, 'LOGIN5', items)).rejects.toMatchObject({ statusCode: 401 });
    });

    it('ask for a verified phone again once the OTP step is switched on', async () => {
      config.PHONE_OTP_REQUIRED = true;
      await expect(resolveCouponDiscount(client, 'LOGIN5', items, unverified)).rejects.toMatchObject({ statusCode: 403 });
    });
  });
});

describe('one switch, read on every request', () => {
  it('turning it on brings the OTP step back without a restart, and turning it off removes it', async () => {
    const e = email();
    await signup({ email: e }); // off: signed in

    config.PHONE_OTP_REQUIRED = true;
    expect((await request(app).get('/api/v1/auth/config')).body.data.phoneOtpRequired).toBe(true);
    const challenged = await login(e);
    expect(challenged.body.data.requiresPhoneVerification).toBe(true);
    expect(challenged.body.data.token).toBeUndefined();

    config.PHONE_OTP_REQUIRED = false;
    const direct = await login(e);
    expect(direct.body.data.token).toEqual(expect.any(String));
  });
});
