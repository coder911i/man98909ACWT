const config = require('../config/env');
const { request: httpRequest, HttpError } = require('../utils/httpClient');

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
      // Timeout and bounded retry live in the shared client. An OTP is
      // time-sensitive: a call that hangs for 15s has already failed the user,
      // so the timeout matters more here than anywhere else.
      response = await httpRequest(url, {
        method: 'POST',
        headers: { authkey: config.MSG91_AUTH_KEY, 'Content-Type': 'application/json' },
        body: '{}'
      }, { timeoutMs: 10000 });
    } catch (error) {
      if (error instanceof HttpError) {
        // A vendor rejection is still a vendor rejection, not a network failure.
        throw new SmsError(`SMS service rejected the request (${error.status || 'network'})`);
      }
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

  return { driver: 'console', devOtp: otp };
};

module.exports = { sendOtpSms, SmsError };
