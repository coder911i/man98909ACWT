const crypto = require('crypto');
const payu = require('../config/payu');

// PayU's hosted-checkout hash formula reserves 5 named UDF (user-defined
// field) slots plus 6 trailing blanks before the salt. We don't use UDFs,
// so they're always empty strings — but the pipe count must match exactly
// or PayU rejects the hash.
const buildRequestHashSequence = ({ txnid, amount, productinfo, firstname, email }) =>
  `${payu.MERCHANT_KEY}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|||||||||||${payu.SALT}`;

// Reverse formula: salt|status|udf10..udf1|email|... — that is 10 empty UDF
// slots, i.e. 11 pipes between status and email. PayU prepends
// additionalCharges (with a trailing pipe) when it applied any.
const buildResponseHashSequence = ({ status, txnid, amount, productinfo, firstname, email, additionalCharges }) =>
  `${additionalCharges ? `${additionalCharges}|` : ''}${payu.SALT}|${status}|||||||||||${email}|${firstname}|${productinfo}|${amount}|${txnid}|${payu.MERCHANT_KEY}`;

const sha512 = (input) => crypto.createHash('sha512').update(input).digest('hex');

/**
 * Build the hidden-form fields the frontend auto-submits to PayU's hosted
 * checkout page (payu.PAYMENT_URL) to start a payment.
 */
const createPaymentRequest = ({ txnid, amount, productinfo, firstname, email, phone }) => {
  if (!payu.MERCHANT_KEY || !payu.SALT) {
    throw new Error('PayU merchant key/salt not configured');
  }

  // PayU rejects the whole transaction if surl/furl are missing — and since
  // these are optional in env.js, a missing one here would otherwise surface
  // only as JSON.stringify silently dropping the key from the API response.
  if (!payu.SURL || !payu.FURL) {
    throw new Error('PayU success/failure redirect URLs (PAYU_SURL/PAYU_FURL) not configured');
  }

  // PayU expects amount as a plain decimal string (e.g. "499.00"), not paise.
  const formattedAmount = Number(amount).toFixed(2);

  const hash = sha512(
    buildRequestHashSequence({ txnid, amount: formattedAmount, productinfo, firstname, email })
  );

  return {
    action: payu.PAYMENT_URL,
    params: {
      key: payu.MERCHANT_KEY,
      txnid,
      amount: formattedAmount,
      productinfo,
      firstname,
      email,
      phone,
      surl: payu.SURL,
      furl: payu.FURL,
      hash
    }
  };
};

/**
 * Verify the hash PayU sends back on the surl/furl postback. `status` must
 * be the value PayU actually returned ('success' | 'failure' | ...), not an
 * assumption based on which URL was hit.
 */
const verifyResponseHash = ({ status, txnid, amount, productinfo, firstname, email, hash, additionalCharges }) => {
  if (!hash) return false;

  const expectedHash = sha512(
    buildResponseHashSequence({ status, txnid, amount, productinfo, firstname, email, additionalCharges })
  );

  return expectedHash === hash;
};

module.exports = {
  createPaymentRequest,
  verifyResponseHash
};
