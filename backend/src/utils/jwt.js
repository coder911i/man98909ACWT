const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');

// Pinned explicitly everywhere we sign/verify so a token crafted with
// `alg: none` or a different algorithm can never be accepted (algorithm
// confusion attack).
const ALGORITHM = 'HS256';
const ISSUER = 'astro-backend';

const signAccessToken = (user) => {
  return jwt.sign(
    { sub: user.id, role: user.role, typ: 'access' },
    config.JWT_SECRET,
    {
      algorithm: ALGORITHM,
      expiresIn: config.JWT_ACCESS_EXPIRATION,
      issuer: ISSUER
    }
  );
};

// Throws (jsonwebtoken's TokenExpiredError / JsonWebTokenError) on any
// failure — expired, bad signature, wrong algorithm, missing claims, or a
// refresh token presented here instead of an access token.
const verifyAccessToken = (token) => {
  const decoded = jwt.verify(token, config.JWT_SECRET, {
    algorithms: [ALGORITHM],
    issuer: ISSUER
  });

  if (decoded.typ !== 'access' || !decoded.sub) {
    throw new Error('Invalid token type');
  }

  return decoded;
};

const signRefreshToken = (user) => {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    { sub: user.id, typ: 'refresh', jti },
    config.JWT_SECRET,
    {
      algorithm: ALGORITHM,
      expiresIn: config.JWT_REFRESH_EXPIRATION,
      issuer: ISSUER
    }
  );

  return { token, jti };
};

const verifyRefreshToken = (token) => {
  const decoded = jwt.verify(token, config.JWT_SECRET, {
    algorithms: [ALGORITHM],
    issuer: ISSUER
  });

  if (decoded.typ !== 'refresh' || !decoded.sub) {
    throw new Error('Invalid token type');
  }

  return decoded;
};

// Short-lived proof that someone just passed the email/password check but still
// has to confirm their phone by OTP. It is NOT a session: it cannot be used as
// an access token (different `typ`), only to complete the OTP step.
const signPhoneChallengeToken = (user) =>
  jwt.sign({ sub: user.id, typ: 'phone-challenge' }, config.JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: '15m',
    issuer: ISSUER
  });

const verifyPhoneChallengeToken = (token) => {
  const decoded = jwt.verify(token, config.JWT_SECRET, {
    algorithms: [ALGORITHM],
    issuer: ISSUER
  });

  if (decoded.typ !== 'phone-challenge' || !decoded.sub) {
    throw new Error('Invalid token type');
  }

  return decoded;
};

// Refresh tokens are stored server-side by this hash, never in plaintext —
// a leaked DB row alone can't be replayed without the original signed JWT.
const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

module.exports = {
  ALGORITHM,
  ISSUER,
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  signPhoneChallengeToken,
  verifyPhoneChallengeToken,
  hashToken
};
