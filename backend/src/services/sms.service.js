const config = require('../config/env');

class SmsError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Send an OTP SMS to `phone` (E.164 digits, e.g. "+919876543210").
 *
 *  - SMS_DRIVER=msg91   -> real SMS through MSG91's OTP API (needs
 *                          MSG91_AUTH_KEY and an approved DLT template ID).
 *  - SMS_DRIVER=console -> logs the OTP instead of sending (local testing
 *                          only; refused in production so a missing config can
 *                          never silently "send" nothing).
 *
 * Returns { driver, devOtp? }; `devOtp` is only present for the console driver.
 */
const sendOtpSms = async (phone, otp) => {
  const digits = phone.replace(/\D/g, '');

  if (config.SMS_DRIVER === 'msg91') {
    if (!config.MSG91_AUTH_KEY || !config.MSG91_OTP_TEMPLATE_ID) {
      throw new SmsError('SMS service is not configured', 503);
    }

    const url = new URL('https://control.msg91.com/api/v5/otp');
    url.searchParams.set('template_id', config.MSG91_OTP_TEMPLATE_ID);
    url.searchParams.set('mobile', digits);
    url.searchParams.set('otp', otp);

    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { authkey: config.MSG91_AUTH_KEY, 'Content-Type': 'application/json' },
        body: '{}'
      });
    } catch (error) {
      throw new SmsError('Could not reach the SMS service');
    }

    const result = await response.json().catch(() => ({}));
    // MSG91 answers 200 with { type: "success" | "error", message }.
    if (!response.ok || result.type === 'error') {
      console.error('[SMS] MSG91 rejected the request:', result.message || response.status);
      throw new SmsError('Could not send the OTP. Please try again.');
    }

    return { driver: 'msg91' };
  }

  if (config.NODE_ENV === 'production') {
    throw new SmsError('SMS service is not configured', 503);
  }

  console.log(`[SMS:console] OTP for ${phone}: ${otp}`);
  return { driver: 'console', devOtp: otp };
};

module.exports = { sendOtpSms, SmsError };
