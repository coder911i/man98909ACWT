const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../server');
const config = require('../src/config/env');
// Import the mock directly (not via '../src/models') so this is the exact
// same module instance jest.config's moduleNameMapper substitutes for
// every '../models' require() inside the app — same absolute file path,
// same Jest module-registry entry, same in-memory state.
const mockModels = require('./helpers/mockModels');
const { extractCookie } = require('./helpers/cookies');

const REFRESH_COOKIE = 'refresh_token';

const uniqueEmail = () => `user_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`;

const uniquePhone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

// Step 1 only: creates the account and returns the OTP challenge.
const signupOnly = (overrides = {}) =>
  request(app)
    .post('/api/v1/auth/signup')
    .send({
      email: uniqueEmail(),
      password: 'CorrectPassword123!',
      name: 'Test User',
      phone: uniquePhone(),
      ...overrides
    });

const sendOtp = (challengeToken, extra = {}) =>
  request(app).post('/api/v1/auth/otp/send').send({ challengeToken, ...extra });

const verifyOtp = (challengeToken, code, extra = {}) =>
  request(app).post('/api/v1/auth/otp/verify').send({ challengeToken, code, ...extra });

// The whole customer flow (signup -> SMS OTP -> verify) so the many tests that
// just need a logged-in user can keep using one helper. The SMS driver is
// "console" in tests, which hands the OTP back as `devOtp`.
const signup = async (overrides = {}) => {
  const created = await signupOnly(overrides);
  const challengeToken = created.body.data.challengeToken;
  const sent = await sendOtp(challengeToken);
  return verifyOtp(challengeToken, sent.body.data.devOtp);
};

// The helpers above run the full signup -> SMS OTP -> verify flow, so the OTP step is switched ON
// for this whole file. (With it switched off - the default - see otpSwitch.test.js.)
let otpWasRequired;
beforeAll(() => {
  otpWasRequired = config.PHONE_OTP_REQUIRED;
  config.PHONE_OTP_REQUIRED = true;
});
afterAll(() => {
  config.PHONE_OTP_REQUIRED = otpWasRequired;
});

beforeEach(() => {
  mockModels.__reset();
});

describe('POST /auth/signup and /auth/login', () => {
  test('signup alone issues no session - only a phone-verification challenge', async () => {
    const res = await signupOnly();

    expect(res.status).toBe(201);
    expect(res.body.data.requiresPhoneVerification).toBe(true);
    expect(res.body.data.challengeToken).toEqual(expect.any(String));
    expect(res.body.data.token).toBeUndefined();
    expect(extractCookie(res, REFRESH_COOKIE)).toBeFalsy();
  });

  test('signup rejects a missing or invalid mobile number', async () => {
    expect((await signupOnly({ phone: undefined })).status).toBe(400);
    expect((await signupOnly({ phone: '12345' })).status).toBe(400);
  });

  test('verifying the OTP issues an access token and a refresh_token cookie', async () => {
    const res = await signup();

    expect(res.status).toBe(200);
    expect(res.body.data.user.phoneVerified).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.password).toBeUndefined();
    expect(extractCookie(res, REFRESH_COOKIE)).toEqual(expect.stringContaining(`${REFRESH_COOKIE}=`));
  });

  test('login with correct credentials returns 200 and a token', async () => {
    const email = uniqueEmail();
    await signup({ email });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'CorrectPassword123!' });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('login with wrong password returns a generic 401 (no user enumeration)', async () => {
    const email = uniqueEmail();
    await signup({ email });

    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPassword!' });
    const noSuchUser = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail(), password: 'WrongPassword!' });

    expect(wrongPassword.status).toBe(401);
    expect(noSuchUser.status).toBe(401);
    expect(wrongPassword.body.message).toBe(noSuchUser.body.message);
  });

  test('the access token never carries the password hash', async () => {
    const res = await signup();
    const decoded = jwt.decode(res.body.data.token);
    expect(decoded.password).toBeUndefined();
    expect(decoded.sub).toEqual(expect.any(String));
  });
});

describe('GET /auth/me (protect middleware)', () => {
  test('valid access token -> 200', async () => {
    const signupRes = await signup();
    const token = signupRes.body.data.token;

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(signupRes.body.data.user.id);
  });

  test('missing token -> 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  test('malformed/modified token -> 401', async () => {
    const signupRes = await signup();
    const tampered = signupRes.body.data.token.slice(0, -2) + 'xx';

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${tampered}`);
    expect(res.status).toBe(401);
  });

  test('token signed with the wrong secret -> 401', async () => {
    const forged = jwt.sign({ sub: 'someone', typ: 'access' }, 'a-completely-different-secret', {
      algorithm: 'HS256',
      expiresIn: '15m',
      issuer: 'astro-backend'
    });

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  test('expired token -> 401', async () => {
    const expired = jwt.sign({ sub: 'someone', typ: 'access' }, config.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '-10s',
      issuer: 'astro-backend'
    });

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  test('token signed with an unsupported algorithm -> 401', async () => {
    const wrongAlg = jwt.sign({ sub: 'someone', typ: 'access' }, config.JWT_SECRET, {
      algorithm: 'HS512',
      expiresIn: '15m',
      issuer: 'astro-backend'
    });

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${wrongAlg}`);
    expect(res.status).toBe(401);
  });

  test('a refresh token presented as an access token -> 401', async () => {
    const signupRes = await signup();
    const refreshCookie = extractCookie(signupRes, REFRESH_COOKIE);
    const rawRefreshToken = refreshCookie.split('=')[1];

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${rawRefreshToken}`);
    expect(res.status).toBe(401);
  });

  test("JWT.sub referencing a deleted user -> 401", async () => {
    const signupRes = await signup();
    const token = signupRes.body.data.token;
    const userId = signupRes.body.data.user.id;

    const users = mockModels.__getUsers();
    const idx = users.findIndex((u) => u.id === userId);
    users.splice(idx, 1);

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});

describe('Authorization (roles)', () => {
  test('USER hitting an ADMIN-only endpoint -> 403', async () => {
    const signupRes = await signup();
    const token = signupRes.body.data.token;

    const res = await request(app).get('/api/v1/users').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  test('ADMIN hitting an ADMIN-only endpoint -> 200', async () => {
    const email = uniqueEmail();
    const signupRes = await signup({ email });
    const userId = signupRes.body.data.user.id;

    const users = mockModels.__getUsers();
    const user = users.find((u) => u.id === userId);
    user.role = 'ADMIN';

    // Re-login so the access token embeds the promoted role.
    const loginRes = await request(app).post('/api/v1/auth/login').send({ email, password: 'CorrectPassword123!' });

    const res = await request(app).get('/api/v1/users').set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(res.status).toBe(200);
  });
});

describe('POST /auth/refresh', () => {
  test('valid refresh cookie -> new access token + rotated cookie', async () => {
    const signupRes = await signup();
    const refreshCookie = extractCookie(signupRes, REFRESH_COOKIE);

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));

    // The rotated refresh cookie is the property that actually matters
    // here — two access tokens signed for the same user within the same
    // second can be byte-identical (JWT `iat` is second-granular and
    // access tokens carry no `jti`), which is harmless, not a bug.
    const newCookie = extractCookie(res, REFRESH_COOKIE);
    expect(newCookie).not.toBe(refreshCookie);
  });

  test('missing refresh cookie -> 401', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
  });

  test('garbage/invalid refresh token -> 401', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `${REFRESH_COOKIE}=not-a-real-token`);
    expect(res.status).toBe(401);
  });

  test('expired refresh token -> 401', async () => {
    const expired = jwt.sign({ sub: 'someone', typ: 'refresh', jti: 'x' }, config.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '-10s',
      issuer: 'astro-backend'
    });

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `${REFRESH_COOKIE}=${expired}`);
    expect(res.status).toBe(401);
  });

  test('a previously-rotated (revoked) refresh token cannot be reused', async () => {
    const signupRes = await signup();
    const firstCookie = extractCookie(signupRes, REFRESH_COOKIE);

    const firstRefresh = await request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookie);
    expect(firstRefresh.status).toBe(200);

    // Replaying the original (now-rotated) cookie must fail.
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookie);
    expect(replay.status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  test('logout revokes the refresh token so it cannot be reused', async () => {
    const signupRes = await signup();
    const refreshCookie = extractCookie(signupRes, REFRESH_COOKIE);

    const logoutRes = await request(app).post('/api/v1/auth/logout').set('Cookie', refreshCookie);
    expect(logoutRes.status).toBe(200);

    const refreshAfterLogout = await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(refreshAfterLogout.status).toBe(401);
  });
});

describe('POST /auth/change-password', () => {
  test('changing password revokes previously issued refresh sessions', async () => {
    const email = uniqueEmail();
    const signupRes = await signup({ email });
    const accessToken = signupRes.body.data.token;
    const refreshCookie = extractCookie(signupRes, REFRESH_COOKIE);

    const changeRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'CorrectPassword123!', newPassword: 'BrandNewPassword456!' });

    expect(changeRes.status).toBe(200);

    const refreshAfterChange = await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(refreshAfterChange.status).toBe(401);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({ email, password: 'CorrectPassword123!' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({ email, password: 'BrandNewPassword456!' });
    expect(newLogin.status).toBe(200);
  });

  test('wrong current password is rejected', async () => {
    const signupRes = await signup();
    const accessToken = signupRes.body.data.token;

    const res = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'NotTheRealPassword', newPassword: 'BrandNewPassword456!' });

    expect(res.status).toBe(401);
  });
});
