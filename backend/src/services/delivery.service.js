const { isPincodeBlocked, deliveryWindow } = require('./settings.service');
const shiprocketService = require('./shiprocket.service');

const TTL_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 3500;
const cache = new Map(); // `${pin}:${cod}` -> { at, value }

/** Rejects if `promise` takes longer than `ms`, so a slow courier API can never stall checkout. */
const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

/**
 * Can we deliver to this PIN, and how long will it take?
 *
 *   1. PIN codes the admin has blocked are never served.
 *   2. If Shiprocket is configured, its answer decides serviceability and the number of days.
 *      If it cannot be reached we do NOT block the customer: a third-party outage must not stop sales.
 *   3. Otherwise the admin's "delivery in N-M days" setting is used.
 *
 * Resolves to { serviceable, reason?, minDays, maxDays, source } where reason is 'blocked' | 'courier'.
 */
const checkDelivery = async (pincode, settings, { cod = false } = {}) => {
  const pin = String(pincode || '').trim();
  const fallback = { minDays: settings.deliveryMinDays, maxDays: Math.max(settings.deliveryMaxDays, settings.deliveryMinDays), source: 'settings', freight: null, courier: null };

  if (isPincodeBlocked(settings, pin)) return { serviceable: false, reason: 'blocked', ...fallback };

  const key = `${pin}:${cod}`;
  const hit = cache.get(key);
  let live = hit && Date.now() - hit.at < TTL_MS ? hit.value : undefined;

  if (live === undefined) {
    try {
      live = await withTimeout(shiprocketService.checkServiceability(pin, { cod }), TIMEOUT_MS);
      if (live) cache.set(key, { at: Date.now(), value: live }); // unknown answers are not cached
    } catch (error) {
      live = null; // unreachable / not configured: fall back
    }
  }

  if (!live) return { serviceable: true, ...fallback, freight: null, courier: null };
  if (!live.serviceable) return { serviceable: false, reason: 'courier', ...fallback, freight: null, courier: null };

  const minDays = live.minDays || fallback.minDays;
  const maxDays = Math.max(live.maxDays || fallback.maxDays, minDays);
  return {
    serviceable: true,
    minDays,
    maxDays,
    source: 'shiprocket',
    // PRD H6.10 - the courier's own quote for this pickup-to-delivery pair. Null
    // when Shiprocket served the PIN but quoted nothing, which is a different fact
    // from "free delivery"; the caller then falls back to the admin's flat fee.
    freight: live.freight ?? null,
    codCharge: live.codCharge ?? null,
    courier: live.courier ?? null
  };
};

/** The promised delivery window (calendar dates) for a result of checkDelivery. */
const windowFor = (result, settings, from = new Date()) =>
  deliveryWindow(settings, from, { min: result.minDays, max: result.maxDays });

const clearCache = () => cache.clear();

module.exports = { checkDelivery, windowFor, clearCache };
