const request = require('supertest');
const app = require('../server');
const mockModels = require('./helpers/mockModels');
const { signAccessToken } = require('../src/utils/jwt');
const { normalizePhone, maskPhone } = require('../src/services/otp.service');
const { resolveCouponDiscount } = require('../src/services/coupon.service');
const config = require('../src/config/env');

const PASSWORD = 'CorrectPassword123!';
let n = 0;
const email = () => `otp_${Date.now()}_${++n}@example.com`;
const phone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

const signupOnly = (overrides = {}) =>
  request(app).post('/api/v1/auth/signup').send({ email: email(), password: PASSWORD, name: 'Test', phone: phone(), ...overrides });
const send = (challengeToken, extra = {}) => request(app).post('/api/v1/auth/otp/send').send({ challengeToken, ...extra });
const verify = (challengeToken, code, extra = {}) =>
  request(app).post('/api/v1/auth/otp/verify').send({ challengeToken, code, ...extra });

// These tests cover the mobile-OTP step, so it is switched ON for this whole file.
// (With it switched off - the default - see otpSwitch.test.js.)
let otpWasRequired;
beforeAll(() => {
  otpWasRequired = config.PHONE_OTP_REQUIRED;
  config.PHONE_OTP_REQUIRED = true;
});
afterAll(() => {
  config.PHONE_OTP_REQUIRED = otpWasRequired;
});

beforeEach(() => mockModels.__reset());

describe('phone normalisation', () => {
  it('accepts common Indian formats and rejects everything else', () => {
    expect(normalizePhone('9876543210')).toBe('+919876543210');
    expect(normalizePhone('+91 98765 43210')).toBe('+919876543210');
    expect(normalizePhone('09876543210')).toBe('+919876543210');
    expect(normalizePhone('919876543210')).toBe('+919876543210');
    expect(normalizePhone('5876543210')).toBeNull(); // not a mobile prefix
    expect(normalizePhone('98765')).toBeNull();
    expect(normalizePhone('')).toBeNull();
    expect(maskPhone('+919876543210')).toBe('+91XXXXX210');
  });
});

describe('OTP login flow', () => {
  it('an unverified customer who logs in gets a challenge, not a session', async () => {
    const e = email();
    await signupOnly({ email: e });
    const res = await request(app).post('/api/v1/auth/login').send({ email: e, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.requiresPhoneVerification).toBe(true);
    expect(res.body.data.token).toBeUndefined();
  });

  it('the challenge token cannot be used as an access token', async () => {
    const { body } = await signupOnly();
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${body.data.challengeToken}`);
    expect(res.status).toBe(401);
  });

  it('a wrong code is rejected and the right one still works afterwards', async () => {
    const { body } = await signupOnly();
    const challenge = body.data.challengeToken;
    const sent = await send(challenge);

    expect((await verify(challenge, '000000' === sent.body.data.devOtp ? '111111' : '000000')).status).toBe(400);
    const ok = await verify(challenge, sent.body.data.devOtp);
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toEqual(expect.any(String));
  });

  it('a used code cannot be replayed', async () => {
    const { body } = await signupOnly();
    const challenge = body.data.challengeToken;
    const sent = await send(challenge);
    await verify(challenge, sent.body.data.devOtp).expect(200);
    expect((await verify(challenge, sent.body.data.devOtp)).status).toBe(400);
  });

  it('five wrong guesses lock the code, even for the correct one', async () => {
    const { body } = await signupOnly();
    const challenge = body.data.challengeToken;
    const sent = await send(challenge);
    const wrong = sent.body.data.devOtp === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i += 1) {
      await verify(challenge, wrong).expect(400);
    }
    const locked = await verify(challenge, sent.body.data.devOtp);
    expect(locked.status).toBe(429);
  });

  it('enforces a resend cooldown', async () => {
    const { body } = await signupOnly();
    await send(body.data.challengeToken).expect(200);
    const again = await send(body.data.challengeToken);
    expect(again.status).toBe(429);
    expect(again.body.errors.retryAfter).toBeGreaterThan(0);
  });

  it('refuses a number that is already verified on another account', async () => {
    const shared = phone();
    const first = await signupOnly({ phone: shared });
    const sent = await send(first.body.data.challengeToken);
    await verify(first.body.data.challengeToken, sent.body.data.devOtp).expect(200);

    const second = await signupOnly({ phone: shared });
    const res = await send(second.body.data.challengeToken);
    expect(res.status).toBe(409);
  });

  it('lets a customer correct a wrong number during verification', async () => {
    const { body } = await signupOnly({ phone: '9000000001' });
    const corrected = phone();
    const sent = await send(body.data.challengeToken, { phone: corrected });
    const ok = await verify(body.data.challengeToken, sent.body.data.devOtp, { phone: corrected });

    expect(ok.status).toBe(200);
    expect(ok.body.data.user.phone).toBe(`+91${corrected}`);
  });

  it('rejects an invalid or missing challenge', async () => {
    expect((await send('not-a-token')).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/otp/send').send({})).status).toBe(401);
  });

  it('admin accounts skip the OTP step', async () => {
    const e = email();
    const created = await signupOnly({ email: e });
    const user = mockModels.__getUsers().find((u) => u.email === e);
    user.role = 'ADMIN'; // unverified phone on purpose

    const res = await request(app).post('/api/v1/auth/login').send({ email: e, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(created.status).toBe(201);
  });
});

describe('login-only coupon rule', () => {
  const coupon = (over = {}) => ({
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
    products: [],
    ...over
  });
  const client = (c) => ({ coupon: { findUnique: async () => c } });
  const items = [{ productId: 'p', categoryId: 'cat', lineTotal: 1000 }];

  it('rejects guests', async () => {
    await expect(resolveCouponDiscount(client(coupon()), 'LOGIN5', items)).rejects.toMatchObject({ statusCode: 401 });
  });

  it('rejects customers whose phone is not verified', async () => {
    await expect(
      resolveCouponDiscount(client(coupon()), 'LOGIN5', items, { user: { id: 'u', phoneVerified: false } })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('gives a verified customer the discount', async () => {
    const res = await resolveCouponDiscount(client(coupon()), 'LOGIN5', items, { user: { id: 'u', phoneVerified: true } });
    expect(res.discountAmount).toBe(50);
  });

  it('leaves ordinary coupons usable by guests', async () => {
    const res = await resolveCouponDiscount(client(coupon({ requiresLogin: false })), 'LOGIN5', items);
    expect(res.discountAmount).toBe(50);
  });
});

describe('access tokens still work for an OTP-verified session', () => {
  it('signAccessToken tokens pass /auth/me', async () => {
    const { body } = await signupOnly();
    const sent = await send(body.data.challengeToken);
    const ok = await verify(body.data.challengeToken, sent.body.data.devOtp);
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${ok.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.phoneVerified).toBe(true);
    expect(typeof signAccessToken).toBe('function');
  });
});
