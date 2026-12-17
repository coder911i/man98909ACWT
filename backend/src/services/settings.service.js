const { StoreSettings } = require('../models');

const DEFAULTS = {
  shippingFee: 0,
  shippingRateMode: 'flat',
  freeShippingAbove: null,
  codFee: 0,
  codEnabled: true,
  codAdvanceEnabled: false,
  codAdvanceAbove: 1500,
  codAdvanceAmount: 49,
  codAdvanceHighAbove: null,
  codAdvanceHighAmount: 99,
  codAdvanceCoversDelivery: false,
  codRequiresAccount: true,
  prepaidDiscountType: 'none',
  prepaidDiscountValue: 0,
  prepaidDiscountMax: null,
  deliveryMinDays: 4,
  deliveryMaxDays: 6,
  unserviceablePincodes: [],
  addOnMaxPrice: 0,
  // PRD B5. Empty by default so the frontend keeps using its own fallback copy
  // until an admin deliberately saves something.
  whyChooseUsPoints: [],
  whatsappNumber: null,
  whatsappMessage: null,
  whatsappSupportHours: null,
  whatsappVisible: true,
  // PRD H3.9. Empty means "use the shipped copy in messaging.service.js".
  messageTemplates: {},
  // PRD H1.5
  newArrivalDays: 30,
  newArrivalCount: 8
};

const PREPAID_TYPES = ['none', 'flat', 'percent'];
/** PRD H6.10 - how the delivery charge is decided. */
const SHIPPING_RATE_MODES = ['flat', 'live'];

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** "110001, 560001\n400001" -> ['110001','560001','400001'] (valid 6-digit PINs only, no repeats). */
const parsePincodeList = (text) => [
  ...new Set(
    String(text || '')
      .split(/[\s,;]+/)
      .map((p) => p.trim())
      .filter((p) => /^[1-9]\d{5}$/.test(p))
  )
];

/**
 * "Why Choose Us" points are stored as JSON text: an ordered list of
 * { title, text, icon, visible }. A malformed value must not break the whole
 * settings read, so anything unparseable becomes an empty list and the frontend
 * falls back to its own copy.
 */
const parsePoints = (raw) => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p === 'object')
      .map((p) => ({
        title: String(p.title || '').slice(0, 120),
        text: String(p.text || '').slice(0, 300),
        icon: String(p.icon || '').slice(0, 20),
        visible: p.visible !== false
      }))
      .filter((p) => p.title);
  } catch {
    return [];
  }
};

/**
 * Notification templates are JSON text: { TYPE: "wording with {placeholders}" }.
 * Anything unparseable becomes an empty object so the shipped copy is used,
 * rather than a settings read blowing up over one bad character.
 */
const parseTemplates = (raw) => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.trim()) out[key] = value.slice(0, 1000);
    }
    return out;
  } catch {
    return {};
  }
};

const toSettings = (row) =>
  row
    ? {
        shippingFee: Number(row.shippingFee),
        shippingRateMode: SHIPPING_RATE_MODES.includes(row.shippingRateMode) ? row.shippingRateMode : 'flat',
        freeShippingAbove: row.freeShippingAbove == null ? null : Number(row.freeShippingAbove),
        codFee: Number(row.codFee),
        codEnabled: Boolean(row.codEnabled),
        codAdvanceEnabled: Boolean(row.codAdvanceEnabled),
        codAdvanceAbove: Number(row.codAdvanceAbove),
        codAdvanceAmount: Number(row.codAdvanceAmount),
        codAdvanceHighAbove: row.codAdvanceHighAbove == null ? null : Number(row.codAdvanceHighAbove),
        codAdvanceHighAmount: Number(row.codAdvanceHighAmount),
        codAdvanceCoversDelivery: Boolean(row.codAdvanceCoversDelivery),
        codRequiresAccount: row.codRequiresAccount === undefined ? true : Boolean(row.codRequiresAccount),
        prepaidDiscountType: PREPAID_TYPES.includes(row.prepaidDiscountType) ? row.prepaidDiscountType : 'none',
        prepaidDiscountValue: Number(row.prepaidDiscountValue || 0),
        prepaidDiscountMax: row.prepaidDiscountMax == null ? null : Number(row.prepaidDiscountMax),
        deliveryMinDays: Number(row.deliveryMinDays ?? DEFAULTS.deliveryMinDays),
        deliveryMaxDays: Number(row.deliveryMaxDays ?? DEFAULTS.deliveryMaxDays),
        unserviceablePincodes: parsePincodeList(row.unserviceablePincodes),
        addOnMaxPrice: Number(row.addOnMaxPrice || 0),
        whyChooseUsPoints: parsePoints(row.whyChooseUsPoints),
        whatsappNumber: row.whatsappNumber || null,
        whatsappMessage: row.whatsappMessage || null,
        whatsappSupportHours: row.whatsappSupportHours || null,
        whatsappVisible: row.whatsappVisible === undefined ? true : Boolean(row.whatsappVisible),
        messageTemplates: parseTemplates(row.messageTemplates),
        newArrivalDays: Number(row.newArrivalDays ?? DEFAULTS.newArrivalDays),
        newArrivalCount: Number(row.newArrivalCount ?? DEFAULTS.newArrivalCount)
      }
    : { ...DEFAULTS };

/** Current checkout charges. Falls back to "everything free" until an admin saves some. */
const getCheckoutSettings = async () => toSettings(await StoreSettings.findUnique({ where: { id: 1 } }));

/**
 * What the storefront may see: everything except the list of PIN codes we do not deliver to
 * (that is checked per PIN, on request, instead of being published).
 */
const publicSettings = (settings) => {
  // Notification templates are admin content: the wording of a message is not
  // something the storefront needs, and publishing it would let anyone read the
  // copy before it is sent.
  const { unserviceablePincodes, messageTemplates, ...rest } = settings;
  return rest;
};

/**
 * The only place shipping and COD charges are worked out. Used by order
 * creation (authoritative) and mirrored by the checkout page for display, so
 * the number shown before "Place order" is the number charged.
 *
 * Shipping is judged on the subtotal before any coupon, and COD adds its fee
 * on top of that - neither changes after the buyer picks a payment method.
 */
/**
 * The delivery charge for an order.
 *
 * PRD H6.10. Two modes, chosen by the admin:
 *   'flat' - the configured fee, whatever the destination.
 *   'live' - Shiprocket's own quote for this pickup-to-delivery pair.
 *
 * Three rules keep this honest:
 *   - the free-shipping threshold wins in both modes; it is the admin's promise.
 *   - a live quote is only used when it is a real number. A served PIN with no
 *     quote, an unreachable courier and an unconfigured integration all fall back
 *     to the flat fee rather than charging zero.
 *   - this function is pure. The caller fetches the quote and passes it in, so the
 *     number charged is the number that was shown.
 *
 * `liveQuote` = { freight, codCharge } from delivery.checkDelivery, or null.
 */
const computeCharges = (settings, subtotal, paymentMethod, liveQuote = null) => {
  const free = settings.freeShippingAbove != null && subtotal >= settings.freeShippingAbove;

  // Number(null) is 0 and Number(undefined) is NaN, so a plain isFinite check would
  // read a MISSING quote as "free delivery". Absent has to be tested before it is
  // coerced, or every failed vendor call would ship for nothing.
  const asCharge = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, n) : null;
  };

  const liveFreight =
    settings.shippingRateMode === 'live' ? asCharge(liveQuote?.freight) : null;

  const shippingFee = free ? 0 : (liveFreight !== null ? liveFreight : settings.shippingFee);

  // The courier's COD surcharge replaces the shop's only when a live quote supplied
  // one; otherwise the configured fee stands.
  const liveCod =
    settings.shippingRateMode === 'live' ? asCharge(liveQuote?.codCharge) : null;

  return {
    shippingFee,
    codFee: paymentMethod === 'cod' ? (liveCod !== null ? liveCod : settings.codFee) : 0,
    shippingSource: free ? 'free-threshold' : (liveFreight !== null ? 'shiprocket' : 'flat')
  };
};

/**
 * Cash discount for paying online (never for COD). `base` is what the buyer owes for the goods
 * after any coupon. The discount can never take the goods below zero.
 */
const computePrepaidDiscount = (settings, base, paymentMethod) => {
  if (paymentMethod !== 'payu') return 0;
  const type = settings.prepaidDiscountType;
  const value = Number(settings.prepaidDiscountValue) || 0;
  if (!['flat', 'percent'].includes(type) || value <= 0 || base <= 0) return 0;

  let discount = type === 'flat' ? value : (base * value) / 100;
  if (type === 'percent' && settings.prepaidDiscountMax != null && settings.prepaidDiscountMax > 0) {
    discount = Math.min(discount, settings.prepaidDiscountMax);
  }
  return round2(Math.min(discount, base));
};

/**
 * COD advance: the part of a COD order paid online up front; the rest is cash on delivery.
 *  - high-risk rule: an order whose total reaches the threshold pays a small fixed advance
 *    (two tiers, e.g. 49 / 99);
 *  - "covers delivery": every COD order pays at least its delivery charge up front (partial COD).
 * The larger of the two applies. The advance never swallows the whole order - some balance
 * must always remain for delivery. `shippingFee` is the delivery charge of this order.
 */
const computeAdvance = (settings, total, paymentMethod, shippingFee = 0) => {
  if (paymentMethod !== 'cod') return 0;

  let advance = 0;
  if (settings.codAdvanceEnabled && total >= settings.codAdvanceAbove) {
    const high = settings.codAdvanceHighAbove != null && total >= settings.codAdvanceHighAbove;
    advance = high ? settings.codAdvanceHighAmount : settings.codAdvanceAmount;
  }
  if (settings.codAdvanceCoversDelivery) {
    advance = Math.max(advance, Number(shippingFee) || 0);
  }
  return advance > 0 && advance < total ? round2(advance) : 0;
};

/** True when we do not deliver to this PIN code. */
const isPincodeBlocked = (settings, pincode) => (settings.unserviceablePincodes || []).includes(String(pincode || '').trim());

/** The "Delivery by" window as calendar days from `from` (inclusive of both ends). */
const deliveryWindow = (settings, from = new Date(), days) => {
  const min = days ? days.min : settings.deliveryMinDays;
  const max = days ? days.max : settings.deliveryMaxDays;
  const add = (n) => new Date(from.getTime() + n * 24 * 60 * 60 * 1000);
  return { from: add(min), to: add(Math.max(max, min)), minDays: min, maxDays: Math.max(max, min) };
};

const saveCheckoutSettings = async (input) => {
  const data = {};

  const fail = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
  };

  const money = (value, label) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 100000) {
      throw fail(`${label} must be a number between 0 and 100000`);
    }
    return Math.round(n * 100) / 100;
  };
  const flag = (v) => v === true || v === 'true';

  if (input.shippingFee !== undefined) data.shippingFee = money(input.shippingFee, 'Shipping fee');
  if (input.codFee !== undefined) data.codFee = money(input.codFee, 'COD fee');
  if (input.freeShippingAbove !== undefined) {
    data.freeShippingAbove =
      input.freeShippingAbove === null || input.freeShippingAbove === ''
        ? null
        : money(input.freeShippingAbove, 'Free-shipping threshold');
  }
  if (input.shippingRateMode !== undefined) {
    const mode = String(input.shippingRateMode || '').toLowerCase();
    if (!SHIPPING_RATE_MODES.includes(mode)) {
      throw fail(`Shipping rate mode must be one of: ${SHIPPING_RATE_MODES.join(', ')}`);
    }
    data.shippingRateMode = mode;
  }

  if (input.codEnabled !== undefined) data.codEnabled = flag(input.codEnabled);
  if (input.codAdvanceEnabled !== undefined) data.codAdvanceEnabled = flag(input.codAdvanceEnabled);
  if (input.codAdvanceAbove !== undefined) data.codAdvanceAbove = money(input.codAdvanceAbove, 'Advance threshold');
  if (input.codAdvanceAmount !== undefined) data.codAdvanceAmount = money(input.codAdvanceAmount, 'Advance amount');
  if (input.codAdvanceHighAmount !== undefined) {
    data.codAdvanceHighAmount = money(input.codAdvanceHighAmount, 'Higher advance amount');
  }
  if (input.codAdvanceHighAbove !== undefined) {
    data.codAdvanceHighAbove =
      input.codAdvanceHighAbove === null || input.codAdvanceHighAbove === ''
        ? null
        : money(input.codAdvanceHighAbove, 'Higher-advance threshold');
  }
  if (input.codAdvanceCoversDelivery !== undefined) data.codAdvanceCoversDelivery = flag(input.codAdvanceCoversDelivery);
  if (input.codRequiresAccount !== undefined) data.codRequiresAccount = flag(input.codRequiresAccount);

  if (input.prepaidDiscountType !== undefined) {
    if (!PREPAID_TYPES.includes(input.prepaidDiscountType)) {
      throw fail(`Prepaid discount type must be one of: ${PREPAID_TYPES.join(', ')}`);
    }
    data.prepaidDiscountType = input.prepaidDiscountType;
  }
  if (input.prepaidDiscountValue !== undefined) data.prepaidDiscountValue = money(input.prepaidDiscountValue, 'Prepaid discount');
  if (input.prepaidDiscountMax !== undefined) {
    data.prepaidDiscountMax =
      input.prepaidDiscountMax === null || input.prepaidDiscountMax === ''
        ? null
        : money(input.prepaidDiscountMax, 'Prepaid discount cap');
  }
  if (data.prepaidDiscountType !== undefined || data.prepaidDiscountValue !== undefined) {
    // judged on the result, so changing only the value (or only the type) is checked too
    const current = await getCheckoutSettings();
    const type = data.prepaidDiscountType ?? current.prepaidDiscountType;
    const value = data.prepaidDiscountValue ?? current.prepaidDiscountValue;
    if (type === 'percent' && value > 100) throw fail('A percentage discount cannot be more than 100');
  }

  const days = (value, label) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > 60) throw fail(`${label} must be a whole number of days between 0 and 60`);
    return n;
  };
  if (input.deliveryMinDays !== undefined) data.deliveryMinDays = days(input.deliveryMinDays, 'Earliest delivery');
  if (input.deliveryMaxDays !== undefined) data.deliveryMaxDays = days(input.deliveryMaxDays, 'Latest delivery');
  if (data.deliveryMinDays !== undefined && data.deliveryMaxDays !== undefined && data.deliveryMaxDays < data.deliveryMinDays) {
    throw fail('Latest delivery cannot be earlier than the earliest delivery');
  }

  if (input.unserviceablePincodes !== undefined) {
    const raw = Array.isArray(input.unserviceablePincodes) ? input.unserviceablePincodes.join(',') : String(input.unserviceablePincodes || '');
    const list = parsePincodeList(raw);
    const bad = raw
      .split(/[\s,;]+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .filter((p) => !/^[1-9]\d{5}$/.test(p));
    if (bad.length) throw fail(`These are not valid 6-digit PIN codes: ${bad.slice(0, 5).join(', ')}`);
    if (list.length > 5000) throw fail('At most 5000 PIN codes can be blocked');
    data.unserviceablePincodes = list.length ? list.join(',') : null;
  }
  if (input.addOnMaxPrice !== undefined) data.addOnMaxPrice = money(input.addOnMaxPrice, 'Add-on price limit');

  // PRD B5 — content that used to be code constants.
  if (input.whyChooseUsPoints !== undefined) {
    const points = Array.isArray(input.whyChooseUsPoints) ? input.whyChooseUsPoints : [];
    if (points.length > 12) throw fail('At most 12 "Why Choose Us" points');

    const clean = points
      .filter((p) => p && typeof p === 'object')
      .map((p) => ({
        title: String(p.title || '').trim().slice(0, 120),
        text: String(p.text || '').trim().slice(0, 300),
        icon: String(p.icon || '').trim().slice(0, 20),
        visible: p.visible !== false
      }))
      .filter((p) => p.title);

    // Stored as JSON text; an empty list means "use the built-in copy".
    data.whyChooseUsPoints = clean.length ? JSON.stringify(clean) : null;
  }

  if (input.whatsappNumber !== undefined) {
    const raw = String(input.whatsappNumber || '').replace(/\D/g, '');
    // Empty clears it; anything else must be a usable Indian mobile number.
    if (raw && !/^91[6-9]\d{9}$/.test(raw) && !/^[6-9]\d{9}$/.test(raw)) {
      throw fail('WhatsApp number must be a 10-digit Indian mobile number');
    }
    data.whatsappNumber = raw || null;
  }
  if (input.whatsappMessage !== undefined) {
    data.whatsappMessage = String(input.whatsappMessage || '').trim().slice(0, 500) || null;
  }
  if (input.whatsappSupportHours !== undefined) {
    data.whatsappSupportHours = String(input.whatsappSupportHours || '').trim().slice(0, 120) || null;
  }
  if (input.whatsappVisible !== undefined) data.whatsappVisible = flag(input.whatsappVisible);

  // PRD H3.9. Only known template keys are accepted, so a typo cannot silently
  // create a template nothing ever reads.
  if (input.messageTemplates !== undefined) {
    const KNOWN = ['ORDER_CONFIRMED', 'COD_CONFIRM', 'ORDER_STATUS'];
    const raw = input.messageTemplates && typeof input.messageTemplates === 'object' ? input.messageTemplates : {};
    const clean = {};
    for (const key of KNOWN) {
      const value = raw[key];
      if (typeof value === 'string' && value.trim()) clean[key] = value.trim().slice(0, 1000);
    }
    data.messageTemplates = Object.keys(clean).length ? JSON.stringify(clean) : null;
  }

  // PRD H1.5 - the badge window and the rail size.
  if (input.newArrivalDays !== undefined) {
    const n = Number(input.newArrivalDays);
    if (!Number.isInteger(n) || n < 1 || n > 365) {
      throw fail('New-arrival window must be a whole number of days between 1 and 365');
    }
    data.newArrivalDays = n;
  }
  if (input.newArrivalCount !== undefined) {
    const n = Number(input.newArrivalCount);
    if (!Number.isInteger(n) || n < 1 || n > 24) {
      throw fail('New-arrival count must be a whole number between 1 and 24');
    }
    data.newArrivalCount = n;
  }

  const row = await StoreSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  return toSettings(row);
};

module.exports = {
  SHIPPING_RATE_MODES,
  getCheckoutSettings,
  publicSettings,
  computeCharges,
  computePrepaidDiscount,
  computeAdvance,
  isPincodeBlocked,
  deliveryWindow,
  parsePincodeList,
  saveCheckoutSettings
};
