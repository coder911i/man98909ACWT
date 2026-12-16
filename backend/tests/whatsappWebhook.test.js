const crypto = require('crypto');
const request = require('supertest');
const app = require('../server');
const config = require('../src/config/env');

/**
 * PRD B1 / H9.5 — the WhatsApp webhook.
 *
 * The POST endpoint is public by necessity, because Meta calls it. What makes
 * that safe is the signature: every real delivery is an HMAC of the raw body
 * keyed with the app secret. An unsigned or wrongly signed POST must be refused,
 * not quietly accepted — otherwise anyone who learns the URL can inject messages
 * that look like they came from a customer.
 */

const originalConfig = { ...config };
const configure = (over = {}) => Object.assign(config, over);

const SECRET = 'test-app-secret';
const TOKEN = 'test-verify-token';

const sign = (body, secret = SECRET) =>
  `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;

const payload = JSON.stringify({
  object: 'whatsapp_business_account',
  entry: [{ id: '1', changes: [{ field: 'messages', value: { messages: [] } }] }]
});

beforeEach(() => {
  Object.assign(config, originalConfig);
  configure({ WHATSAPP_APP_SECRET: SECRET, WHATSAPP_VERIFY_TOKEN: TOKEN });
});

afterAll(() => Object.assign(config, originalConfig));

describe('WhatsApp webhook — URL verification (GET)', () => {
  it('echoes the challenge when the token matches', async () => {
    const res = await request(app)
      .get('/api/v1/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': TOKEN, 'hub.challenge': '12345' })
      .expect(200);

    // Meta expects the raw challenge back, not JSON.
    expect(res.text).toBe('12345');
  });

  it('refuses a wrong token', async () => {
    await request(app)
      .get('/api/v1/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '1' })
      .expect(403);
  });

  it('refuses when no verify token is configured', async () => {
    configure({ WHATSAPP_VERIFY_TOKEN: undefined });
    await request(app)
      .get('/api/v1/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': '', 'hub.challenge': '1' })
      .expect(403);
  });
});

describe('WhatsApp webhook — deliveries (POST)', () => {
  it('accepts a correctly signed payload', async () => {
    await request(app)
      .post('/api/v1/whatsapp/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', sign(payload))
      .send(payload)
      .expect(200);
  });

  it('refuses a payload with no signature', async () => {
    await request(app)
      .post('/api/v1/whatsapp/webhook')
      .set('Content-Type', 'application/json')
      .send(payload)
      .expect(401);
  });

  it('refuses a payload signed with the wrong secret', async () => {
    await request(app)
      .post('/api/v1/whatsapp/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', sign(payload, 'not-the-secret'))
      .send(payload)
      .expect(401);
  });

  it('refuses a body that was altered after signing', async () => {
    const tampered = payload.replace('whatsapp_business_account', 'something_else');
    await request(app)
      .post('/api/v1/whatsapp/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', sign(payload)) // signature of the ORIGINAL
      .send(tampered)
      .expect(401);
  });

  it('refuses everything when no app secret is configured', async () => {
    configure({ WHATSAPP_APP_SECRET: undefined });
    // Without a secret the endpoint cannot authenticate anything, so it must not
    // accept anything either.
    await request(app)
      .post('/api/v1/whatsapp/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', sign(payload))
      .send(payload)
      .expect(503);
  });

  it('refuses a malformed signature header without crashing', async () => {
    await request(app)
      .post('/api/v1/whatsapp/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', 'sha256=not-hex')
      .send(payload)
      .expect(401);
  });
});
