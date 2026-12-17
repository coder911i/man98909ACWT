const { successResponse, errorResponse } = require('../utils/response');
const { getCheckoutSettings, publicSettings, saveCheckoutSettings, computeCharges } = require('../services/settings.service');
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

/**
 * The WhatsApp contact details and "Why Choose Us" copy (Public).
 *
 * PRD B5: these used to be code constants, so changing the number or the wording
 * needed a deploy. Only the fields a storefront needs are returned — never the
 * unserviceable PIN list or the money rules.
 */
const getPublicSettings = async (req, res, next) => {
  try {
    const settings = await getCheckoutSettings();
    return successResponse(res, 'Settings retrieved successfully', {
      whatsappNumber: settings.whatsappNumber || null,
      whatsappMessage: settings.whatsappMessage || null,
      whatsappSupportHours: settings.whatsappSupportHours || null,
      whatsappVisible: settings.whatsappVisible !== false,
      whyChooseUsPoints: settings.whyChooseUsPoints || [],
      // PRD H1.5 - the badge window and rail size, so the homepage does not have
      // to hard-code numbers an admin can change.
      newArrivalDays: settings.newArrivalDays,
      newArrivalCount: settings.newArrivalCount
    });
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

    // PRD H6.10 - the freight for this destination, so the checkout can show the
    // exact delivery charge before payment. Worked out with the same function the
    // order uses, so what is shown is what is charged.
    //
    // `subtotal` is what the client is carrying; when it is absent we report the
    // quote alone and leave the threshold decision to the caller.
    const subtotal = req.query.subtotal !== undefined ? Number(req.query.subtotal) : null;
    const charges =
      subtotal !== null && Number.isFinite(subtotal)
        ? computeCharges(settings, subtotal, req.query.cod === '1' ? 'cod' : 'payu', delivery)
        : null;

    return successResponse(res, 'PIN code checked', {
      ...pin,
      serviceable: delivery.serviceable,
      ...(delivery.reason ? { reason: delivery.reason } : {}),
      minDays: promised.minDays,
      maxDays: promised.maxDays,
      deliveryFrom: promised.from,
      deliveryTo: promised.to,
      // The courier's own quote, and whose it is.
      freight: delivery.freight ?? null,
      courier: delivery.courier ?? null,
      ...(charges
        ? {
            shippingFee: charges.shippingFee,
            codFee: charges.codFee,
            shippingSource: charges.shippingSource
          }
        : {})
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getPublicCheckoutSettings, getPublicSettings, getAdminCheckoutSettings, updateCheckoutSettings, checkPincode };
