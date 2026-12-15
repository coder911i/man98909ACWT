jest.mock('../src/services/googleAuth.service', () => {
  class GoogleAuthError extends Error {
    constructor(message, status = 401) {
      super(message);
      this.name = 'GoogleAuthError';
      this.status = status;
    }
  }
  return { verifyGoogleCredential: jest.fn(), GoogleAuthError };
});

const request = require('supertest');
const app = require('../server');
const { verifyGoogleCredential, GoogleAuthError } = require('../src/services/googleAuth.service');
const mockModels = require('./helpers/mockModels');

const post = (body) => request(app).post('/api/v1/auth/google').send(body);

describe('Google sign-in', () => {
  beforeEach(() => {
    mockModels.__reset();
    verifyGoogleCredential.mockReset();
  });

  it('rejects a request without a credential', async () => {
    verifyGoogleCredential.mockRejectedValue(new GoogleAuthError('Google credential is required', 400));
    await post({}).expect(400);
  });

  it('rejects a token Google does not vouch for', async () => {
    verifyGoogleCredential.mockRejectedValue(new GoogleAuthError('Could not verify the Google sign-in token', 401));
    await post({ credential: 'not-a-real-token' }).expect(401);
  });

  it('creates the account and hands out the 5% welcome coupon on first sign-in', async () => {
    verifyGoogleCredential.mockResolvedValue({
      email: 'newbie@example.com',
      name: 'New Bie',
      googleId: 'g-1',
      picture: null
    });

    const res = await post({ credential: 'good-token' }).expect(200);

    expect(res.body.data.firstLogin).toBe(true);
    expect(res.body.data.user.email).toBe('newbie@example.com');
    expect(res.body.data.token).toBeTruthy();

    const coupon = res.body.data.welcomeCoupon;
    expect(coupon).not.toBeNull();
    expect(coupon.discountPercent).toBe(5);
    expect(coupon.code).toMatch(/^WELCOME5[A-Z2-9]{6}$/);

    const created = await mockModels.User.findUnique({ where: { email: 'newbie@example.com' } });
    expect(created).not.toBeNull();
    // No usable password is ever set for a Google-created account.
    expect(created.password).not.toBe('good-token');
  });

  it('does not hand out a second coupon to a returning customer', async () => {
    await mockModels.User.create({
      data: { email: 'returning@example.com', name: 'Returning', password: 'hash', role: 'USER' }
    });

    verifyGoogleCredential.mockResolvedValue({
      email: 'returning@example.com',
      name: 'Returning',
      googleId: 'g-2',
      picture: null
    });

    const res = await post({ credential: 'good-token' }).expect(200);

    expect(res.body.data.firstLogin).toBe(false);
    expect(res.body.data.welcomeCoupon).toBeNull();
  });
});
