const { RefreshToken } = require('../models');
const { signRefreshToken, hashToken } = require('./jwt');
const { parseDurationMs } = require('./duration');
const config = require('../config/env');

/**
 * Issues a new refresh token for a user, persisting only its hash.
 * Returns the raw token (for the Set-Cookie header) — never store this.
 */
const issueRefreshToken = async (user, { userAgent, ipAddress } = {}) => {
  const { token } = signRefreshToken(user);
  const expiresAt = new Date(Date.now() + parseDurationMs(config.JWT_REFRESH_EXPIRATION));

  await RefreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: userAgent ? userAgent.slice(0, 255) : null,
      ipAddress: ipAddress || null
    }
  });

  return token;
};

/**
 * Looks up the DB record for a raw refresh token. Returns null if it
 * doesn't exist, is revoked, or has expired — all treated identically by
 * callers so we never leak *why* a refresh token was rejected.
 */
const findActiveRefreshToken = async (rawToken) => {
  const record = await RefreshToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });

  if (!record) return null;
  if (record.revokedAt) return null;
  if (record.expiresAt.getTime() <= Date.now()) return null;

  return record;
};

/**
 * Rotation: the presented refresh token is revoked and replaced by a
 * freshly issued one in a single logical step, so a stolen-but-already-used
 * refresh token can never be replayed again.
 */
const rotateRefreshToken = async (record, user, { userAgent, ipAddress } = {}) => {
  const newToken = await issueRefreshToken(user, { userAgent, ipAddress });

  await RefreshToken.update({
    where: { id: record.id },
    data: {
      revokedAt: new Date(),
      replacedByTokenHash: hashToken(newToken)
    }
  });

  return newToken;
};

const revokeRefreshToken = async (rawToken) => {
  const tokenHash = hashToken(rawToken);
  await RefreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() }
  });
};

/** Used on logout-everywhere, password change, or a detected reuse attack. */
const revokeAllUserRefreshTokens = async (userId) => {
  await RefreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() }
  });
};

module.exports = {
  issueRefreshToken,
  findActiveRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens
};
