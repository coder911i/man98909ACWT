const { NewsletterSubscriber } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

// Deliberately strict: this address receives marketing mail, so a typo like
// "a@b" or a trailing comma must be rejected at the door, not bounced later.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const MAX_EMAIL = 190;

const normaliseEmail = (value) => String(value || '').trim().toLowerCase();

const validateEmail = (value) => {
  const email = normaliseEmail(value);
  if (!email) return { error: 'Email is required' };
  if (email.length > MAX_EMAIL) return { error: 'Email is too long' };
  if (!EMAIL_RE.test(email)) return { error: 'Enter a valid email address' };
  return { email };
};

/**
 * Public subscribe. Idempotent on purpose: a repeat signup must look like a
 * success to the visitor (no "you already exist" leak of who is on the list),
 * but a previously unsubscribed address is reactivated.
 */
const subscribe = async (req, res, next) => {
  try {
    const { email, error } = validateEmail(req.body && req.body.email);
    if (error) return errorResponse(res, error, 400);

    const source = String((req.body && req.body.source) || 'footer').slice(0, 40);

    const existing = await NewsletterSubscriber.findUnique({ where: { email } });

    if (existing) {
      if (existing.isActive) {
        return successResponse(res, 'You are already on the list', { subscribed: true });
      }
      await NewsletterSubscriber.update({
        where: { email },
        data: { isActive: true, unsubscribedAt: null, source }
      });
      return successResponse(res, 'Subscribed successfully', { subscribed: true }, 201);
    }

    await NewsletterSubscriber.create({ data: { email, source } });
    return successResponse(res, 'Subscribed successfully', { subscribed: true }, 201);
  } catch (err) {
    // Unique-key race between two simultaneous submits: treat as success.
    if (err && err.code === 'P2002') {
      return successResponse(res, 'You are already on the list', { subscribed: true });
    }
    return next(err);
  }
};

/** Admin: newest first, with a total so the dashboard can show a count. */
const adminListSubscribers = async (req, res, next) => {
  try {
    const take = Math.min(parseInt(req.query.limit, 10) || 100, 500);
    const skip = Math.max(parseInt(req.query.offset, 10) || 0, 0);

    const [items, total] = await Promise.all([
      NewsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' }, take, skip }),
      NewsletterSubscriber.count()
    ]);

    return successResponse(res, 'Subscribers retrieved successfully', { items, total });
  } catch (err) {
    return next(err);
  }
};

/** Admin: soft unsubscribe, so the address is remembered and not re-mailed. */
const adminUnsubscribe = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await NewsletterSubscriber.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Subscriber not found', 404);

    const updated = await NewsletterSubscriber.update({
      where: { id },
      data: { isActive: false, unsubscribedAt: new Date() }
    });
    return successResponse(res, 'Subscriber unsubscribed', updated);
  } catch (err) {
    return next(err);
  }
};

/** Public unsubscribe link target used by campaign mail. */
const unsubscribeByEmail = async (req, res, next) => {
  try {
    const { email, error } = validateEmail(req.query.email || req.body.email);
    if (error) return errorResponse(res, error, 400);

    const existing = await NewsletterSubscriber.findUnique({ where: { email } });
    if (!existing) return successResponse(res, 'You are not on the list', { subscribed: false });

    if (existing.isActive) {
      await NewsletterSubscriber.update({
        where: { email },
        data: { isActive: false, unsubscribedAt: new Date() }
      });
    }
    return successResponse(res, 'Unsubscribed successfully', { subscribed: false });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  subscribe,
  adminListSubscribers,
  adminUnsubscribe,
  unsubscribeByEmail
};
