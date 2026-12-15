// Minimal "15m" / "7d" / "30s" / "1h" -> milliseconds parser so we don't
// need an extra dependency just to compute cookie maxAge / DB expiresAt
// from the same JWT_ACCESS_EXPIRATION / JWT_REFRESH_EXPIRATION strings
// jsonwebtoken already accepts.
const UNIT_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000
};

const parseDurationMs = (value) => {
  if (typeof value === 'number') return value * 1000;

  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(String(value).trim());
  if (!match) {
    throw new Error(`Invalid duration string: "${value}". Use formats like "15m", "7d", "30s".`);
  }

  const [, amount, unit] = match;
  return parseInt(amount, 10) * UNIT_MS[unit.toLowerCase()];
};

module.exports = { parseDurationMs };
