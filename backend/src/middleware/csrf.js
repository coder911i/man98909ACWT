const config = require('../config/env');

const allowedOrigins = config.FRONTEND_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * CSRF defense-in-depth for the two endpoints that authenticate purely via
 * an ambient cookie (/auth/refresh, /auth/logout) rather than a header the
 * browser won't attach cross-site: SameSite=Lax on the refresh cookie
 * already stops it being sent on a cross-site POST, but older browsers
 * without full SameSite support fall back to this Origin check.
 */
const verifyOrigin = (req, res, next) => {
  const origin = req.headers.origin;

  // No Origin header means a same-origin request or a non-browser client
  // (curl/Postman/mobile app) — neither can be forged by a malicious page.
  if (!origin) {
    return next();
  }

  if (allowedOrigins.includes(origin)) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Request origin not allowed.'
  });
};

module.exports = { verifyOrigin };
