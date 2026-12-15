const crypto = require('crypto');
const { PhoneOtp } = require('../models');
const config = require('../config/env');
const { sendOtpSms } = require('./sms.service');

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

class OtpError extends Error {
  constructor(message, statusCode = 400, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    Object.assign(this, extra);
  }
}

/**
 * Indian mobile numbers only for now: accepts 9876543210, 09876543210,
 * 919876543210, +91 98765 43210 ... and returns "+919876543210", or null.
 */
const normalizePhone = (raw) => {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return /^91[6-9]\d{9}$/.test(digits) ? `+${digits}` : null;
};

const maskPhone = (phone) => (phone ? `${phone.slice(0, 3)}XXXXX${phone.slice(-3)}` : null);

// Keyed hash: a leaked table can't be brute-forced offline as easily as a
// plain 6-digit hash, since the key never leaves the server.
const hashCode = (phone, code) =>
  crypto.createHmac('sha256', config.JWT_SECRET || 'dev-secret').update(`${phone}:${code}`).digest('hex');

const generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

/** Create and SMS a new OTP. Enforces a resend cooldown and an hourly cap. */
const sendOtp = async (phone) => {
  const now = Date.now();
  const recent = await PhoneOtp.findMany({
    where: { phone, createdAt: { gte: new Date(now - 60 * 60 * 1000) } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true }
  });

  if (recent.length >= MAX_SENDS_PER_HOUR) {
    throw new OtpError('Too many OTP requests for this number. Please try again in an hour.', 429);
  }
  if (recent.length > 0) {
    const waitMs = RESEND_COOLDOWN_MS - (now - recent[0].createdAt.getTime());
    if (waitMs > 0) {
      const waitSeconds = Math.ceil(waitMs / 1000);
      throw new OtpError(`Please wait ${waitSeconds}s before requesting another OTP.`, 429, { retryAfter: waitSeconds });
    }
  }

  const code = generateCode();

  // Only the newest code is ever valid.
  await PhoneOtp.updateMany({ where: { phone, consumedAt: null }, data: { consumedAt: new Date() } });
  const record = await PhoneOtp.create({
    data: { phone, codeHash: hashCode(phone, code), expiresAt: new Date(now + OTP_TTL_MS) }
  });

  try {
    const sent = await sendOtpSms(phone, code);
    return {
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendInSeconds: RESEND_COOLDOWN_MS / 1000,
      ...(sent.devOtp ? { devOtp: sent.devOtp } : {})
    };
  } catch (error) {
    // The user never got the code, so don't make them wait out the cooldown.
    await PhoneOtp.delete({ where: { id: record.id } }).catch(() => {});
    throw error;
  }
};

/** Check a code. Consumes it on success; burns attempts on failure. */
const verifyOtp = async (phone, code) => {
  const record = await PhoneOtp.findFirst({
    where: { phone, consumedAt: null },
    orderBy: { createdAt: 'desc' }
  });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new OtpError('This OTP has expired. Please request a new one.', 400);
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    throw new OtpError('Too many incorrect attempts. Please request a new OTP.', 429);
  }

  const supplied = Buffer.from(hashCode(phone, String(code || '').trim()));
  const expected = Buffer.from(record.codeHash);
  const matches = supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);

  if (!matches) {
    await PhoneOtp.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
    throw new OtpError('Incorrect OTP. Please check and try again.', 400);
  }

  // Conditional update: two parallel requests can't both consume the same code.
  const consumed = await PhoneOtp.updateMany({
    where: { id: record.id, consumedAt: null },
    data: { consumedAt: new Date() }
  });
  if (consumed.count === 0) {
    throw new OtpError('This OTP has already been used. Please request a new one.', 400);
  }
};

module.exports = { OtpError, normalizePhone, maskPhone, sendOtp, verifyOtp };
