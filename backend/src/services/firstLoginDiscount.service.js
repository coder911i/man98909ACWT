const crypto = require('crypto');
const { Coupon } = require('../models');

// The PRD promises 5% off the first sign-in. It is modelled as an ordinary
// coupon with a personal code, so the existing checkout validation applies and
// no new discount path had to be added to pricing.
const DISCOUNT_PERCENT = 5;
const VALID_DAYS = 30;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 — read out loud safely

const randomSuffix = (length = 6) => {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
};

/**
 * Creates the one-time 5% welcome coupon for a first sign-in.
 *
 * Returns the coupon, or null if one could not be created — a discount must
 * never be the reason a customer cannot sign in.
 */
const issueFirstLoginCoupon = async (user) => {
  const expiresAt = new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = `WELCOME5${randomSuffix()}`;
    try {
      return await Coupon.create({
        data: {
          code,
          description: `Welcome offer: ${DISCOUNT_PERCENT}% off your first order`,
          discountType: 'percentage',
          discountValue: DISCOUNT_PERCENT,
          minOrderAmount: 0,
          applicability: 'all',
          isSingleUse: true,
          requiresLogin: true,
          isActive: true,
          expiresAt
        }
      });
    } catch (error) {
      // P2002 = that code already exists; try another suffix.
      if (!error || error.code !== 'P2002') return null;
    }
  }
  return null;
};

module.exports = { issueFirstLoginCoupon, DISCOUNT_PERCENT, VALID_DAYS };
