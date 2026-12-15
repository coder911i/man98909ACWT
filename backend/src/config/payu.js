const config = require('./env');

// test.payu.in for the sandbox merchant dashboard, secure.payu.in once the
// account is live. Controlled by PAYU_MODE rather than NODE_ENV so staging
// can point at production PayU (or vice versa) independently of the app env.
const PAYU_BASE_URL =
  config.PAYU_MODE === 'production' ? 'https://secure.payu.in' : 'https://test.payu.in';

module.exports = {
  MERCHANT_KEY: config.PAYU_MERCHANT_KEY,
  SALT: config.PAYU_MERCHANT_SALT,
  CLIENT_ID: config.PAYU_CLIENT_ID,
  CLIENT_SECRET: config.PAYU_CLIENT_SECRET,
  BASE_URL: PAYU_BASE_URL,
  PAYMENT_URL: `${PAYU_BASE_URL}/_payment`,
  SURL: config.PAYU_SURL,
  FURL: config.PAYU_FURL
};
