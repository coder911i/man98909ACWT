const { User } = require('../models');
const { verifyAccessToken } = require('../utils/jwt');

const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  phone: true,
  phoneVerified: true,
  role: true
};

const extractBearerToken = (req) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

/**
 * Requires a valid access token. Rejects with 401 on any failure:
 * missing token, malformed token, bad signature, wrong/unsupported
 * algorithm, expired token, wrong token type (e.g. a refresh token used
 * here), or a `sub` that no longer maps to an existing user.
 */
const protect = async (req, res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, no token provided.'
    });
  }

  try {
    const decoded = verifyAccessToken(token);

    const user = await User.findUnique({
      where: { id: decoded.sub },
      select: USER_SELECT
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User associated with this token no longer exists.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    // Log only safe metadata — never the token itself.
    console.error('Authentication failed:', error.name || 'TokenError');
    return res.status(401).json({
      success: false,
      message: 'Not authorized, token validation failed.'
    });
  }
};

/**
 * Same verification as `protect`, but a missing/invalid token is not an
 * error — the request just proceeds unauthenticated (`req.user` stays
 * unset). Used for guest-allowed endpoints (checkout, addresses) that
 * behave differently for a logged-in user without requiring one.
 */
const optionalAuth = async (req, res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = verifyAccessToken(token);
    const user = await User.findUnique({
      where: { id: decoded.sub },
      select: USER_SELECT
    });

    if (user) {
      req.user = user;
    }
  } catch (error) {
    // Invalid/expired token on an optional-auth route just means "treat as
    // guest" — do not block the request.
  }

  next();
};

module.exports = { protect, optionalAuth };
