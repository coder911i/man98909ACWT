const crypto = require('crypto');
const config = require('../config/env');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * WhatsApp Cloud API webhook (PRD B1, H9.5).
 *
 * Two endpoints, and they guard different things:
 *
 *  GET  /webhook — Meta verifies the URL once when it is saved. The only check is
 *                  that the hub.verify_token matches ours.
 *
 *  POST /webhook — every real delivery. This one MUST be signature-verified:
 *                  without it, anyone who learns the URL can inject messages that
 *                  look like they came from a customer. `X-Hub-Signature-256` is
 *                  an HMAC of the raw body keyed with the app secret, so the raw
 *                  bytes have to be used, not a re-serialised object.
 */

/** Constant-time compare, so a wrong signature cannot be found by timing. */
const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const verifySignature = (rawBody, signatureHeader, appSecret) => {
  if (!signatureHeader || !appSecret) return false;

  const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  return safeEqual(expected, signatureHeader);
};

/** GET — the one-time URL verification Meta performs. */
const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode !== 'subscribe' || !config.WHATSAPP_VERIFY_TOKEN) {
    return res.status(403).send('Forbidden');
  }
  if (!safeEqual(token || '', config.WHATSAPP_VERIFY_TOKEN)) {
    return res.status(403).send('Forbidden');
  }

  // Meta expects the raw challenge echoed back, not JSON.
  return res.status(200).send(String(challenge || ''));
};

/**
 * POST — inbound messages and delivery statuses.
 *
 * An unsigned delivery is refused with 401 rather than ignored with 200: Meta
 * retries on a non-2xx, and a forged one should be logged as an attempt, not
 * quietly accepted.
 */
const receiveWebhook = async (req, res, next) => {
  try {
    // No app secret configured means the endpoint cannot authenticate anything,
    // so it refuses everything rather than accepting unverified input.
    if (!config.WHATSAPP_APP_SECRET) {
      return errorResponse(res, 'Webhook is not configured', 503);
    }

    const signature = req.get('X-Hub-Signature-256');
    const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));

    if (!verifySignature(raw, signature, config.WHATSAPP_APP_SECRET)) {
      return errorResponse(res, 'Invalid signature', 401);
    }

    // Acknowledge fast: Meta retries anything that is slow or non-2xx, and a
    // retry storm is worse than a dropped status update.
    res.status(200).json({ success: true });

    // Handling happens after the ack, so a slow handler cannot cause a retry.
    setImmediate(() => {
      try {
        const entries = req.body?.entry || [];
        for (const entry of entries) {
          for (const change of entry.changes || []) {
            const value = change.value || {};
            // Status updates are already reflected by our own order flow; only
            // inbound messages would need a reply, and that is the chatbot's job.
            if (Array.isArray(value.messages) && value.messages.length) {
              // Deliberately a no-op for now: B1's chatbot rules are a business
              // decision, and inventing replies would be worse than silence.
            }
          }
        }
      } catch {
        // A handler failure must never surface after the response was sent.
      }
    });

    return undefined;
  } catch (error) {
    return next(error);
  }
};

module.exports = { verifyWebhook, receiveWebhook, verifySignature };
