const { successResponse, errorResponse } = require('../utils/response');
const { getCheckoutSettings, publicSettings, saveCheckoutSettings } = require('../services/settings.service');
const { lookupPincode } = require('../services/pincode.service');
const { checkDelivery, windowFor } = require('../services/delivery.service');

/** What the checkout page needs to show charges up front (Public). */
const getPublicCheckoutSettings = async (req, res, next) => {
  try {
    return successResponse(res, 'Checkout settings retrieved successfully', publicSettings(await getCheckoutSettings()));
  } catch (error) {
    return next(error);
  }
};

/** The full settings for the admin screen, including the PIN codes we do not deliver to (Admin only). */
const getAdminCheckoutSettings = async (req, res, next) => {
  try {
    return successResponse(res, 'Checkout settings retrieved successfully', await getCheckoutSettings());
  } catch (error) {
    return next(error);
  }
};

const updateCheckoutSettings = async (req, res, next) => {
  try {
    const saved = await saveCheckoutSettings(req.body || {});
    return successResponse(res, 'Checkout settings saved', saved);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.message, error.statusCode);
    return next(error);
  }
};

/**
 * PIN-code check for the address form (Public). Always answers 200 with a
 * `status` of valid | invalid | unverified so the UI never blocks on a slow lookup, plus:
 *   serviceable   false when we do not deliver there (blocked PIN, or no courier serves it)
 *   reason        'blocked' | 'courier' when it is not serviceable
 *   minDays / maxDays / deliveryFrom / deliveryTo   the promised delivery window ("Delivery by 4-6 Oct")
 * Add ?cod=1 to check the Cash-on-Delivery service for that PIN.
 */
const checkPincode = async (req, res, next) => {
  try {
    const pin = await lookupPincode(req.params.pin);
    if (pin.status === 'invalid') return successResponse(res, 'PIN code checked', { ...pin, serviceable: false });

    const settings = await getCheckoutSettings();
    const delivery = await checkDelivery(req.params.pin, settings, { cod: req.query.cod === '1' });
    const promised = windowFor(delivery, settings);
    return successResponse(res, 'PIN code checked', {
      ...pin,
      serviceable: delivery.serviceable,
      ...(delivery.reason ? { reason: delivery.reason } : {}),
      minDays: promised.minDays,
      maxDays: promised.maxDays,
      deliveryFrom: promised.from,
      deliveryTo: promised.to
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getPublicCheckoutSettings, getAdminCheckoutSettings, updateCheckoutSettings, checkPincode };
