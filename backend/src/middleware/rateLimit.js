const rateLimit = require('express-rate-limit');

// Generic responder so limited requests get the same JSON shape as the
// rest of the API instead of express-rate-limit's plain-text default.
const handler = (req, res) => {
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please try again later.'
  });
};

// A single automated test run legitimately exercises many more auth calls
// per "client" than a real one ever would in 15 minutes — rate limiting
// stays fully active in dev/production, just not under `npm test`
// (Jest sets NODE_ENV=test automatically).
const skipInTests = () => process.env.NODE_ENV === 'test';

// Login/signup are brute-force and credential-stuffing targets — limited
// per IP. Keyed loosely (IP only) since pre-auth requests have no user
// identity yet; tightening further (e.g. IP+email) would need a store
// that survives restarts, which is out of scope for a single-instance API.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

// The refresh endpoint is hit automatically by the frontend, so it needs a
// higher ceiling than login, but should still bound abuse of a stolen
// cookie or a runaway refresh loop.
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

// The "Contact Us" form is public and unauthenticated — a prime spam/bot
// target — so it gets the same per-IP ceiling treatment as auth endpoints.
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

// PIN-code lookups fire as the buyer types an address, so they get a roomier ceiling.
const pincodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

// Numerology analyses are cheap but every one writes a report row.
const numerologyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

// Rudraksha calculator runs: cheap to compute, but each one writes a report row.
const rudrakshaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

// The public COD confirmation links: the tokens are 192-bit random, this just stops hammering.
const orderConfirmLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler
});

module.exports = { orderConfirmLimiter, authLimiter, refreshLimiter, contactLimiter, pincodeLimiter, numerologyLimiter, rudrakshaLimiter };
