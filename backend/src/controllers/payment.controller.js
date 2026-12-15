const orderService = require('../services/order.service');
const consultationService = require('../services/consultation.service');
const config = require('../config/env');

// Where the buyer's browser lands after PayU redirects here. The first
// configured frontend origin is used since PAYU_SURL/FURL can only point to
// one place — set FRONTEND_URL with the canonical site first if there are
// multiple.
const primaryFrontendUrl = config.FRONTEND_URL.split(',')[0].trim();

const buildRedirectUrl = (orderId, status, method) =>
  `${primaryFrontendUrl}/order-confirmation?orderId=${encodeURIComponent(orderId || '')}&status=${status}${method ? `&method=${method}` : ''}`;

const buildConsultationRedirectUrl = (bookingId, status) =>
  `${primaryFrontendUrl}/consultation/confirmation?bookingId=${encodeURIComponent(bookingId || '')}&status=${status}`;

/**
 * PayU posts here (surl) after a successful payment attempt. This is a
 * cross-origin form POST from PayU's own domain, not a call from our
 * frontend — see the CORS bypass for this path in server.js.
 */
const handleSuccess = async (req, res) => {
  // PayU is configured with a single surl/furl pair, so consultation
  // bookings (txnid prefix "CON") share these routes with shop orders.
  if (consultationService.isConsultationTxn(req.body && req.body.txnid)) {
    return handleConsultationPostback(req, res);
  }
  try {
    const order = await orderService.verifyAndCompleteOrder(req.body);
    const status = order.status === 'paid' ? 'success' : 'failed';
    // "cod-advance": advance paid online, balance still due in cash on delivery
    const method = Number(order.advanceAmount) > 0 ? 'cod-advance' : undefined;
    return res.redirect(302, buildRedirectUrl(order.id, status, method));
  } catch (error) {
    console.error('[Payment Controller] PayU success postback error:', error.message);
    return res.redirect(302, buildRedirectUrl(null, 'failed'));
  }
};

const handleConsultationPostback = async (req, res) => {
  try {
    const booking = await consultationService.verifyAndCompleteBooking(req.body);
    const status = booking.status === 'paid' || booking.status === 'completed' ? 'success' : 'failed';
    return res.redirect(302, buildConsultationRedirectUrl(booking.id, status));
  } catch (error) {
    console.error('[Payment Controller] PayU consultation postback error:', error.message);
    return res.redirect(302, buildConsultationRedirectUrl(null, 'failed'));
  }
};

/**
 * PayU posts here (furl) after a failed/cancelled payment attempt. Still
 * routed through the same verification path — a failure postback still
 * needs its hash checked before we trust it enough to cancel the order.
 */
const handleFailure = async (req, res) => {
  if (consultationService.isConsultationTxn(req.body && req.body.txnid)) {
    return handleConsultationPostback(req, res);
  }
  try {
    const order = await orderService.verifyAndCompleteOrder(req.body);
    return res.redirect(302, buildRedirectUrl(order.id, 'failed'));
  } catch (error) {
    console.error('[Payment Controller] PayU failure postback error:', error.message);
    return res.redirect(302, buildRedirectUrl(null, 'failed'));
  }
};

module.exports = {
  handleSuccess,
  handleFailure
};
