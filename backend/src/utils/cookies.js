const config = require('../config/env');
const { parseDurationMs } = require('./duration');

const REFRESH_COOKIE_NAME = 'refresh_token';
// Scoped to the auth routes only, so the browser doesn't attach this
// cookie to every unrelated API request — it's only needed by
// /refresh and /logout.
const REFRESH_COOKIE_PATH = '/api/v1/auth';

const baseCookieOptions = () => ({
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax',
  path: REFRESH_COOKIE_PATH,
  domain: config.COOKIE_DOMAIN || undefined
});

const setRefreshCookie = (res, token) => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    maxAge: parseDurationMs(config.JWT_REFRESH_EXPIRATION)
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions());
};

module.exports = {
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
  clearRefreshCookie
};
