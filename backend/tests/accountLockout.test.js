jest.mock('../src/config/mailer', () => ({ sendMail: jest.fn(async () => ({})) }));

const request = require('supertest');
const app = require('../server');
const bcrypt = require('bcryptjs');
const mockModels = require('./helpers/mockModels');

/**
 * PRD H9.3 — brute-force protection per account.
 *
 * IP rate limiting already sits in front of the login route. This is the other
 * half: an attacker who rotates IPs still gets locked out of the one account.
 */

describe('account lockout (PRD H9.3)', () => {
  let account;

  beforeEach(async () => {
    mockModels.__reset();

    account = {
      id: 'u1',
      name: 'Real User',
      email: 'real@example.com',
      password: await bcrypt.hash('correct-password', 4),
      role: 'USER',
      phone: null,
      phoneVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null
    };

    mockModels.User.findUnique = jest.fn(async ({ where }) =>
      where.email === account.email || where.id === account.id ? account : null
    );
    mockModels.User.update = jest.fn(async ({ data }) => {
      Object.assign(account, data);
      return account;
    });
  });

  const attempt = (password) =>
    request(app).post('/api/v1/auth/login').send({ email: account.email, password });

  it('counts a wrong password without revealing that the account exists', async () => {
    const res = await attempt('wrong');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
    expect(account.failedLoginAttempts).toBe(1);
  });

  it('locks the account after five failures', async () => {
    for (let i = 0; i < 4; i += 1) await attempt('wrong');
    expect(account.lockedUntil).toBeNull();

    await attempt('wrong');
    expect(account.lockedUntil).toBeTruthy();
    expect(new Date(account.lockedUntil).getTime()).toBeGreaterThan(Date.now());
  });

  it('refuses the correct password while locked', async () => {
    account.lockedUntil = new Date(Date.now() + 10 * 60 * 1000);

    const res = await attempt('correct-password');
    expect(res.status).toBe(429);
    expect(res.body.message).toMatch(/try again in/i);
  });

  it('lets the user back in once the lock expires', async () => {
    account.lockedUntil = new Date(Date.now() - 1000); // expired a moment ago
    account.failedLoginAttempts = 4;

    const res = await attempt('correct-password');
    // Whatever the session layer needs, it must not be a lockout refusal.
    expect(res.status).not.toBe(429);
  });

  it('clears the counter after a successful login', async () => {
    account.failedLoginAttempts = 3;

    await attempt('correct-password');
    expect(account.failedLoginAttempts).toBe(0);
    expect(account.lockedUntil).toBeNull();
  });

  it('does not tell the caller how many attempts are left', async () => {
    const res = await attempt('wrong');
    // The body is the same generic message as a non-existent account.
    expect(res.body.message).toBe('Invalid email or password');
    expect(JSON.stringify(res.body)).not.toMatch(/attempt/i);
  });
});
