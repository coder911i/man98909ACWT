const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const {
  signAccessToken,
  verifyRefreshToken,
  signPhoneChallengeToken,
  verifyPhoneChallengeToken
} = require('../utils/jwt');
const { OtpError, normalizePhone, maskPhone, sendOtp, verifyOtp } = require('../services/otp.service');
const { SmsError } = require('../services/sms.service');
const config = require('../config/env');
const {
  issueRefreshToken,
  findActiveRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens
} = require('../utils/refreshTokenService');
const { REFRESH_COOKIE_NAME, setRefreshCookie, clearRefreshCookie } = require('../utils/cookies');
const crypto = require('crypto');
const { verifyGoogleCredential, GoogleAuthError } = require('../services/googleAuth.service');
const { issueFirstLoginCoupon, DISCOUNT_PERCENT } = require('../services/firstLoginDiscount.service');

const requestMeta = (req) => ({
  userAgent: req.headers['user-agent'],
  ipAddress: req.ip
});

/**
 * Issues a fresh access + refresh token pair for a user: signs the short
 * lived access token, persists a new refresh token record, and sets it as
 * an HttpOnly cookie. Returns the access token for the JSON response body.
 */
const startSession = async (req, res, user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user, requestMeta(req));
  setRefreshCookie(res, refreshToken);
  return accessToken;
};

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  phone: user.phone,
  phoneVerified: Boolean(user.phoneVerified),
  role: user.role
});

// Customers must confirm their phone by OTP before they get a session - but only while the
// OTP step is switched on (PHONE_OTP_REQUIRED=true). It is read on every call, not once at start-up.
// Admin/astrologer accounts are exempt - the admin panel signs in through
// the same endpoint and has no OTP step.
const otpEnabled = () => Boolean(config.PHONE_OTP_REQUIRED);
const needsPhoneVerification = (user) => otpEnabled() && user.role === 'USER' && !user.phoneVerified;

// "Password OK, now prove the phone": returns a short-lived challenge token
// instead of a session. See verifyPhoneOtp for the step that completes it.
const phoneChallenge = (res, user, message, status = 200) => {
  const phone = normalizePhone(user.phone);
  return successResponse(
    res,
    message,
    {
      requiresPhoneVerification: true,
      challengeToken: signPhoneChallengeToken(user),
      phoneMasked: maskPhone(phone),
      hasPhone: Boolean(phone)
    },
    status
  );
};

// The OTP endpoints stay in the code but answer "off" while the step is switched off, so
// nobody can trigger SMS sends or sign-ins through them in the meantime.
const otpOffResponse = (res) => errorResponse(res, 'Mobile OTP verification is currently switched off', 404);

// What the storefront needs to know about sign-in (public, no secrets).
const getAuthConfig = (req, res) => successResponse(res, 'Auth configuration', { phoneOtpRequired: otpEnabled() });

// Maps OTP/SMS failures to their status code; anything else goes to next().
const handleOtpError = (res, next, error) => {
  if (error instanceof OtpError || error instanceof SmsError) {
    return errorResponse(res, error.message, error.statusCode, error.retryAfter ? { retryAfter: error.retryAfter } : null);
  }
  return next(error);
};

const signup = async (req, res, next) => {
  try {
    const { email, password, name, phone } = req.body;

    if (!email || !password || !name) {
      return errorResponse(res, 'Please provide name, email, and password', 400);
    }

    // A mobile number is always collected (delivery updates; and it is what the OTP goes to
    // when the OTP step is on), so it is required either way.
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return errorResponse(res, 'Please enter a valid 10-digit mobile number', 400);
    }

    const userExists = await User.findUnique({ where: { email } });
    if (userExists) {
      return errorResponse(res, 'User already exists with this email', 400);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      data: {
        email,
        password: hashedPassword,
        name,
        phone: normalizedPhone,
        role: 'USER' // Force USER role. Admin/Astrologer roles must be assigned directly via the database.
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        phoneVerified: true,
        role: true,
        createdAt: true
      }
    });

    // OTP switched on: no session yet, the customer has to verify their phone first.
    if (needsPhoneVerification(newUser)) {
      return phoneChallenge(res, newUser, 'Registration successful. Please verify your mobile number.', 201);
    }

    // OTP switched off: signed in straight away, like a login.
    const userResponse = publicUser(newUser);
    const token = await startSession(req, res, userResponse);
    return successResponse(res, 'Registration successful', { user: userResponse, token }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * User Login
 */
/** Lockout policy. Five failures, then fifteen minutes. */
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

/**
 * Count a failed password attempt and lock the account once the limit is hit.
 *
 * A failure to record the failure must never turn a 401 into a 500 — the caller
 * still gets the same generic message either way.
 */
const registerFailedLogin = async (user) => {
  const attempts = Number(user.failedLoginAttempts || 0) + 1;
  const data = { failedLoginAttempts: attempts };

  if (attempts >= MAX_FAILED_ATTEMPTS) {
    data.lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);
    data.failedLoginAttempts = 0; // the lock is the punishment, not the counter
  }

  await User.update({ where: { id: user.id }, data }).catch(() => {});
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return errorResponse(res, 'Please provide email and password', 400);
    }

    // Deliberately identical error for "no such user" and "wrong password"
    // so a caller can't enumerate registered emails from this endpoint.
    const genericError = () => errorResponse(res, 'Invalid email or password', 401);

    const user = await User.findUnique({ where: { email } });
    if (!user) {
      return genericError();
    }

    // PRD H9.3: per-account lockout. IP limiting is already in front of this
    // route; this catches the attacker who rotates IPs to hammer one account.
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const minutes = Math.max(1, Math.ceil((new Date(user.lockedUntil) - Date.now()) / 60000));
      return errorResponse(
        res,
        `Too many failed attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        429
      );
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await registerFailedLogin(user);
      return genericError();
    }

    // A good password clears the counter, so an honest user who mistyped twice
    // does not carry those failures around.
    if (user.failedLoginAttempts || user.lockedUntil) {
      await User.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null }
      }).catch(() => {});
    }

    if (needsPhoneVerification(user)) {
      return phoneChallenge(res, user, 'Please verify your mobile number to continue.');
    }

    const userResponse = publicUser(user);

    const token = await startSession(req, res, userResponse);

    return successResponse(res, 'Login successful', { user: userResponse, token });
  } catch (error) {
    next(error);
  }
};

/**
 * Loads the user a phone-challenge token was issued for.
 */
const userFromChallenge = async (req, res) => {
  const { challengeToken } = req.body || {};
  if (!challengeToken) {
    errorResponse(res, 'Please log in again to verify your number', 401);
    return null;
  }

  let decoded;
  try {
    decoded = verifyPhoneChallengeToken(challengeToken);
  } catch (error) {
    errorResponse(res, 'Your verification session expired. Please log in again.', 401);
    return null;
  }

  const user = await User.findUnique({ where: { id: decoded.sub } });
  if (!user) {
    errorResponse(res, 'Account not found. Please sign up again.', 401);
    return null;
  }
  return user;
};

// One verified account per number.
const phoneTakenByAnother = async (phone, userId) =>
  Boolean(await User.findFirst({ where: { phone, phoneVerified: true, id: { not: userId } }, select: { id: true } }));

/**
 * Step 2 of login/signup for an unverified customer: SMS an OTP.
 * Body: { challengeToken, phone? } - `phone` is only needed when the account
 * has no valid number yet, or the customer is correcting a wrong one.
 */
const sendPhoneOtp = async (req, res, next) => {
  try {
    if (!otpEnabled()) return otpOffResponse(res);
    const user = await userFromChallenge(req, res);
    if (!user) return undefined;

    const phone = normalizePhone(req.body.phone || user.phone);
    if (!phone) {
      return errorResponse(res, 'Please enter a valid 10-digit mobile number', 400);
    }
    if (await phoneTakenByAnother(phone, user.id)) {
      return errorResponse(res, 'This mobile number is already registered with another account', 409);
    }

    const result = await sendOtp(phone);
    return successResponse(res, 'OTP sent', { phoneMasked: maskPhone(phone), ...result });
  } catch (error) {
    return handleOtpError(res, next, error);
  }
};

/**
 * Step 3: confirm the OTP, mark the phone verified and start the session.
 * Body: { challengeToken, phone?, code }
 */
const verifyPhoneOtp = async (req, res, next) => {
  try {
    if (!otpEnabled()) return otpOffResponse(res);
    const user = await userFromChallenge(req, res);
    if (!user) return undefined;

    const phone = normalizePhone(req.body.phone || user.phone);
    if (!phone) {
      return errorResponse(res, 'Please enter a valid 10-digit mobile number', 400);
    }
    if (!/^\d{6}$/.test(String(req.body.code || '').trim())) {
      return errorResponse(res, 'Please enter the 6-digit OTP', 400);
    }

    await verifyOtp(phone, req.body.code);

    if (await phoneTakenByAnother(phone, user.id)) {
      return errorResponse(res, 'This mobile number is already registered with another account', 409);
    }

    const verified = await User.update({
      where: { id: user.id },
      data: { phone, phoneVerified: true }
    });

    const userResponse = publicUser(verified);
    const token = await startSession(req, res, userResponse);

    return successResponse(res, 'Mobile number verified', { user: userResponse, token });
  } catch (error) {
    return handleOtpError(res, next, error);
  }
};

/**
 * Exchanges a valid refresh token (HttpOnly cookie) for a new access token,
 * rotating the refresh token in the process.
 */
const refresh = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (!rawRefreshToken) {
      return errorResponse(res, 'No refresh token provided', 401);
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch (err) {
      clearRefreshCookie(res);
      return errorResponse(res, 'Invalid or expired refresh token', 401);
    }

    const record = await findActiveRefreshToken(rawRefreshToken);
    if (!record) {
      // A previously-rotated (already revoked) token being replayed is a
      // strong signal of token theft — kill every session for this user.
      await revokeAllUserRefreshTokens(decoded.sub);
      clearRefreshCookie(res);
      return errorResponse(res, 'Invalid or expired refresh token', 401);
    }

    const user = await User.findUnique({
      where: { id: decoded.sub },
      select: { id: true, email: true, name: true, phone: true, phoneVerified: true, role: true }
    });

    if (!user) {
      clearRefreshCookie(res);
      return errorResponse(res, 'User associated with this token no longer exists', 401);
    }

    const newRefreshToken = await rotateRefreshToken(record, user, requestMeta(req));
    setRefreshCookie(res, newRefreshToken);

    const accessToken = signAccessToken(user);

    return successResponse(res, 'Token refreshed successfully', { user, token: accessToken });
  } catch (error) {
    next(error);
  }
};

/**
 * Clears the refresh cookie and revokes the refresh token server-side so
 * it cannot be replayed even if it leaked before logout.
 */
const logout = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (rawRefreshToken) {
      await revokeRefreshToken(rawRefreshToken);
    }

    clearRefreshCookie(res);

    return successResponse(res, 'Logged out successfully', null);
  } catch (error) {
    next(error);
  }
};

/**
 * Changes the current user's password and revokes every existing refresh
 * token, so a credential that may have been compromised (or a device the
 * user no longer trusts) can't keep minting new access tokens.
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return errorResponse(res, 'Please provide currentPassword and newPassword', 400);
    }

    if (newPassword.length < 8) {
      return errorResponse(res, 'New password must be at least 8 characters long', 400);
    }

    const user = await User.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return errorResponse(res, 'Current password is incorrect', 401);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await User.update({
      where: { id: user.id },
      data: { password: hashedPassword }
    });

    await revokeAllUserRefreshTokens(user.id);
    clearRefreshCookie(res);

    return successResponse(res, 'Password changed successfully. Please log in again.', null);
  } catch (error) {
    next(error);
  }
};

// The same shape the browser's type="email" box accepts (plus a dot in the domain). An address
// that box refuses could never be typed into the admin login form again.
const EMAIL_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const MAX_EMAIL_LENGTH = 191; // the width of the users.email column

/**
 * Changes what the current user signs in with: the email, the password, or both. It is one
 * write, so the two can never end up half changed. Like a password change it needs the
 * current password and revokes every existing refresh token.
 * Body: { currentPassword, newEmail?, newPassword? } - a blank or missing one is kept.
 */
const changeLogin = async (req, res, next) => {
  try {
    const { currentPassword, newEmail = '', newPassword = '' } = req.body;

    if ([currentPassword, newEmail, newPassword].some((value) => typeof value !== 'string') || !currentPassword) {
      return errorResponse(res, 'Please provide currentPassword, with newEmail, newPassword or both', 400);
    }

    const email = newEmail.trim();
    if (!email && !newPassword) {
      return errorResponse(res, 'Enter a new email, a new password, or both', 400);
    }
    if (email && (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))) {
      return errorResponse(res, 'Please enter a valid email address', 400);
    }
    if (newPassword) {
      if (newPassword.length < 8) {
        return errorResponse(res, 'New password must be at least 8 characters long', 400);
      }
      // The login page refuses a password made only of spaces.
      if (!newPassword.trim()) {
        return errorResponse(res, 'New password cannot be only spaces', 400);
      }
    }

    const user = await User.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // 400, not 401: the session is fine, so the caller must not treat this as "logged out".
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return errorResponse(res, 'Current password is incorrect', 400);
    }

    const data = {};
    const emailTaken = () => errorResponse(res, 'Another account already uses this email address', 409);

    // The current address sent again (a browser may fill it in) is simply not a change.
    if (email && email !== user.email) {
      // The owner can be this same user when only the capital letters differ.
      const owner = await User.findUnique({ where: { email }, select: { id: true } });
      if (owner && owner.id !== user.id) {
        return emailTaken();
      }
      data.email = email;
    }

    if (newPassword) {
      if (newPassword === currentPassword) {
        return errorResponse(res, 'The new password must be different from the current one', 400);
      }
      data.password = await bcrypt.hash(newPassword, await bcrypt.genSalt(10));
    }

    if (Object.keys(data).length === 0) {
      return errorResponse(res, 'This is already your email address', 400);
    }

    try {
      await User.update({ where: { id: user.id }, data });
    } catch (error) {
      // Someone registered the address between the check above and this write.
      if (error.code === 'P2002') return emailTaken();
      throw error;
    }

    await revokeAllUserRefreshTokens(user.id);
    clearRefreshCookie(res);

    return successResponse(res, 'Login details updated. Please log in again.', {
      email: data.email || user.email,
      emailChanged: Boolean(data.email),
      passwordChanged: Boolean(data.password)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Current Logged-in User Profile
 */
const getMe = async (req, res, next) => {
  try {
    return successResponse(res, 'Profile retrieved successfully', { user: req.user });
  } catch (error) {
    next(error);
  }
};


/**
 * POST /auth/google
 *
 * Sign in (or sign up) with a Google Identity Services credential. The browser
 * never sends us a password: the ID token is verified server-side, and only the
 * email inside a token minted for our own client ID is trusted.
 *
 * A brand-new account gets the 5% first-sign-in coupon the PRD promises. The
 * coupon is returned with the session so the storefront can show it once.
 */
const googleLogin = async (req, res, next) => {
  try {
    const identity = await verifyGoogleCredential(req.body && req.body.credential);

    let user = await User.findUnique({ where: { email: identity.email } });
    const isNewUser = !user;
    let welcomeCoupon = null;

    if (isNewUser) {
      // A random password nobody knows: until the customer sets one, this
      // account can only be entered through Google.
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomPassword, 10);

      user = await User.create({
        data: {
          email: identity.email,
          name: identity.name,
          password: passwordHash,
          role: 'USER'
        }
      });

      const coupon = await issueFirstLoginCoupon(user);
      if (coupon) {
        welcomeCoupon = {
          code: coupon.code,
          discountPercent: DISCOUNT_PERCENT,
          expiresAt: coupon.expiresAt
        };
      }
    }

    if (needsPhoneVerification(user)) {
      return phoneChallenge(res, user, 'Please verify your mobile number to continue.');
    }

    const token = await startSession(req, res, publicUser(user));

    return successResponse(res, 'Signed in with Google', {
      user: publicUser(user),
      token,
      firstLogin: isNewUser,
      welcomeCoupon
    });
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      return errorResponse(res, error.message, error.status);
    }
    return next(error);
  }
};

module.exports = {
  signup,
  googleLogin,
  login,
  sendPhoneOtp,
  verifyPhoneOtp,
  getAuthConfig,
  refresh,
  logout,
  changePassword,
  changeLogin,
  getMe
};
