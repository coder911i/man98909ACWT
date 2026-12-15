const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../server');
const mockModels = require('./helpers/mockModels');
const { extractCookie } = require('./helpers/cookies');

// The admin panel's "Account Settings": change the login email, the password, or both.

const REFRESH_COOKIE = 'refresh_token';
const PASSWORD = 'OldPassword123';
const ADMIN_EMAIL = 'admin@example.com';

const createUser = async (email, role = 'ADMIN') =>
  mockModels.User.create({
    data: { email, role, name: 'Someone', password: await bcrypt.hash(PASSWORD, 4) }
  });

const login = (email, password = PASSWORD) => request(app).post('/api/v1/auth/login').send({ email, password });

const signedIn = async (email = ADMIN_EMAIL, role = 'ADMIN') => {
  const user = await createUser(email, role);
  const res = await login(email);
  return { user, token: res.body.data.token, cookie: extractCookie(res, REFRESH_COOKIE) };
};

// An email change unless the body says otherwise.
const changeLogin = (token, body) =>
  request(app)
    .post('/api/v1/auth/change-login')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: PASSWORD, newEmail: 'owner@example.com', ...body });

const storedEmail = (id) => mockModels.__getUsers().find((u) => u.id === id).email;
const liveSessions = (id) => mockModels.__getRefreshTokens().filter((t) => t.userId === id && !t.revokedAt);

beforeEach(() => mockModels.__reset());
afterEach(() => jest.restoreAllMocks());

describe('POST /auth/change-login: the email', () => {
  test('changes the login email: the new one signs in with the same password, the old one does not', async () => {
    const { user, token } = await signedIn();

    const res = await changeLogin(token, { newEmail: '  owner@example.com  ' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ email: 'owner@example.com', emailChanged: true, passwordChanged: false });
    expect(storedEmail(user.id)).toBe('owner@example.com');
    expect((await login('owner@example.com')).status).toBe(200);
    expect((await login(ADMIN_EMAIL)).status).toBe(401);
  });

  test('signs out every saved session', async () => {
    const { user, token, cookie } = await signedIn();
    await login(ADMIN_EMAIL); // a second device
    expect(liveSessions(user.id)).toHaveLength(2);

    const res = await changeLogin(token);

    expect(liveSessions(user.id)).toHaveLength(0);
    expect(res.headers['set-cookie'].join(';')).toMatch(/refresh_token=;/);
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', `${REFRESH_COOKIE}=${cookie}`);
    expect(refreshed.status).toBe(401);
  });

  test('never changes the password or the role, whatever else is sent', async () => {
    const { user, token } = await signedIn();
    const before = mockModels.__getUsers()[0].password;

    await changeLogin(token, { role: 'USER', password: 'x', name: 'Changed', newPassword: '' });

    const after = mockModels.__getUsers().find((u) => u.id === user.id);
    expect(after).toMatchObject({ password: before, role: 'ADMIN', name: 'Someone' });
  });

  test('refuses a wrong current password with 400 (the session itself is fine) and changes nothing', async () => {
    const { user, token } = await signedIn();

    const res = await changeLogin(token, { currentPassword: 'not-my-password' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Current password is incorrect');
    expect(storedEmail(user.id)).toBe(ADMIN_EMAIL);
    expect(liveSessions(user.id)).toHaveLength(1);
  });

  test.each([
    [{ currentPassword: '' }],
    [{ currentPassword: undefined }],
    [{ currentPassword: 12345678 }],
    [{ newEmail: undefined }],
    [{ newEmail: '   ' }],
    [{ newEmail: null }],
    [{ newEmail: ['owner@example.com'] }],
    [{ newEmail: { not: '' } }],
    [{ newPassword: 123456789 }]
  ])('needs the current password and something to change, all as text: %j', async (body) => {
    const { user, token } = await signedIn();
    const res = await changeLogin(token, body);
    expect(res.status).toBe(400);
    expect(storedEmail(user.id)).toBe(ADMIN_EMAIL);
  });

  test.each([
    'owner',
    'owner@',
    '@example.com',
    'owner@localhost',
    'two words@example.com',
    'owner@@example.com',
    'owner@example..com',
    'owner@-example.com',
    'ownér@example.com',
    `${'a'.repeat(185)}@example.com`
  ])('refuses an address the login box could not accept: %s', async (newEmail) => {
    const { user, token } = await signedIn();
    const res = await changeLogin(token, { newEmail });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Please enter a valid email address');
    expect(storedEmail(user.id)).toBe(ADMIN_EMAIL);
  });

  test.each(['first.last+shop@mail.example.co.in', "o'neil_9@ex-ample.org"])('accepts a normal address: %s', async (newEmail) => {
    const { token } = await signedIn();
    expect((await changeLogin(token, { newEmail })).status).toBe(200);
  });

  test('says so when the address is the current one', async () => {
    const { token, user } = await signedIn();
    const res = await changeLogin(token, { newEmail: ADMIN_EMAIL });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('This is already your email address');
    expect(liveSessions(user.id)).toHaveLength(1);
  });

  test("refuses another account's address", async () => {
    const { user, token } = await signedIn();
    await createUser('customer@example.com', 'USER');

    const res = await changeLogin(token, { newEmail: 'customer@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Another account already uses this email address');
    expect(storedEmail(user.id)).toBe(ADMIN_EMAIL);
  });

  test('allows changing only the capital letters, even where the database ignores case', async () => {
    const { user, token } = await signedIn();
    const realFindUnique = mockModels.User.findUnique;
    // MySQL's default collation: looking up the new spelling finds the admin's own row.
    jest.spyOn(mockModels.User, 'findUnique').mockImplementation(async (args) =>
      args.where.email === 'Admin@Example.com' ? { id: user.id } : realFindUnique(args)
    );

    const res = await changeLogin(token, { newEmail: 'Admin@Example.com' });

    expect(res.status).toBe(200);
    expect(storedEmail(user.id)).toBe('Admin@Example.com');
  });

  test('answers 409 if the address is taken between the check and the write', async () => {
    const { user, token } = await signedIn();
    jest.spyOn(mockModels.User, 'update').mockRejectedValueOnce(Object.assign(new Error('Unique'), { code: 'P2002' }));

    const res = await changeLogin(token);

    expect(res.status).toBe(409);
    expect(liveSessions(user.id)).toHaveLength(1);
  });

  test('is for admins only', async () => {
    const { user, token } = await signedIn('customer@example.com', 'USER');
    const res = await changeLogin(token);
    expect(res.status).toBe(403);
    expect(storedEmail(user.id)).toBe('customer@example.com');
  });

  test('needs a valid session', async () => {
    const res = await request(app).post('/api/v1/auth/change-login').send({ currentPassword: PASSWORD, newEmail: 'a@b.co' });
    expect(res.status).toBe(401);
    expect((await changeLogin('not-a-token')).status).toBe(401);
  });
});

describe('POST /auth/change-login: the password, alone or with the email', () => {
  const NEW_PASSWORD = 'NewPassword456';
  const stored = (id) => ({ ...mockModels.__getUsers().find((u) => u.id === id) });

  test('changes both at once: only the new email with the new password signs in', async () => {
    const { user, token } = await signedIn();
    const update = jest.spyOn(mockModels.User, 'update');

    const res = await changeLogin(token, { newEmail: 'owner@example.com', newPassword: NEW_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ email: 'owner@example.com', emailChanged: true, passwordChanged: true });
    expect(update).toHaveBeenCalledTimes(1); // one write: never half changed
    expect(stored(user.id).password).not.toContain(NEW_PASSWORD);
    expect(liveSessions(user.id)).toHaveLength(0);
    expect((await login('owner@example.com', NEW_PASSWORD)).status).toBe(200);
    expect((await login('owner@example.com', PASSWORD)).status).toBe(401);
    expect((await login(ADMIN_EMAIL, NEW_PASSWORD)).status).toBe(401);
  });

  test.each([
    ['left out', undefined],
    ['blank', ''],
    ['the current one, filled in by the browser', ADMIN_EMAIL]
  ])('changes only the password when the email is %s', async (_how, newEmail) => {
    const { user, token } = await signedIn();

    const res = await changeLogin(token, { newEmail, newPassword: NEW_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ email: ADMIN_EMAIL, emailChanged: false, passwordChanged: true });
    expect(stored(user.id).email).toBe(ADMIN_EMAIL);
    expect((await login(ADMIN_EMAIL, NEW_PASSWORD)).status).toBe(200);
    expect((await login(ADMIN_EMAIL, PASSWORD)).status).toBe(401);
  });

  test.each([
    ['too short', { newPassword: 'short1' }, 'New password must be at least 8 characters long'],
    ['only spaces', { newPassword: '          ' }, 'New password cannot be only spaces'],
    ['the current one', { newPassword: PASSWORD }, 'The new password must be different from the current one'],
    ['sent with a wrong current password', { newPassword: NEW_PASSWORD, currentPassword: 'nope-nope' }, 'Current password is incorrect'],
    ['sent with a bad email', { newPassword: NEW_PASSWORD, newEmail: 'owner@' }, 'Please enter a valid email address']
  ])('changes neither when the new password is %s', async (_why, body, message) => {
    const { user, token } = await signedIn();
    const before = stored(user.id);

    const res = await changeLogin(token, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe(message);
    expect(stored(user.id)).toEqual(before);
    expect(liveSessions(user.id)).toHaveLength(1);
  });

  test("changes neither when the email is another account's", async () => {
    const { user, token } = await signedIn();
    await createUser('customer@example.com', 'USER');
    const before = stored(user.id);

    await changeLogin(token, { newEmail: 'customer@example.com', newPassword: NEW_PASSWORD }).expect(409);

    expect(stored(user.id)).toEqual(before);
  });

  test('a current password shorter than today\'s 8 characters can still be replaced', async () => {
    await mockModels.User.create({
      data: { email: ADMIN_EMAIL, role: 'ADMIN', name: 'A', password: await bcrypt.hash('six666', 4) }
    });
    const token = (await login(ADMIN_EMAIL, 'six666')).body.data.token;

    await changeLogin(token, { currentPassword: 'six666', newEmail: '', newPassword: NEW_PASSWORD }).expect(200);

    expect((await login(ADMIN_EMAIL, NEW_PASSWORD)).status).toBe(200);
  });
});

describe('POST /auth/change-password, as the customer account page calls it', () => {
  test('the new password signs in, the old one does not, and saved sessions end', async () => {
    const { user, token } = await signedIn();

    const res = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: PASSWORD, newPassword: 'NewPassword456' });

    expect(res.status).toBe(200);
    expect(liveSessions(user.id)).toHaveLength(0);
    expect((await login(ADMIN_EMAIL)).status).toBe(401);
    expect((await login(ADMIN_EMAIL, 'NewPassword456')).status).toBe(200);
  });
});
