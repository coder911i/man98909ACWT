// PIN-code check for delivery addresses, using India Post's free public lookup.
// It is a convenience layer, never a gate on its own availability: if the
// lookup is down or slow we say "unverified" and let the order continue, so a
// third-party outage can't stop customers from checking out.

const PIN_RE = /^[1-9]\d{5}$/;
const TTL_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 4000;

const cache = new Map(); // pin -> { at, result }

/**
 * Resolves to one of:
 *   { status: 'valid', city, state }   India Post knows this PIN
 *   { status: 'invalid' }              format is wrong, or India Post says it doesn't exist
 *   { status: 'unverified' }           lookup unavailable - treat as acceptable
 */
const lookupPincode = async (pin) => {
  const code = String(pin || '').trim();
  if (!PIN_RE.test(code)) return { status: 'invalid' };

  const hit = cache.get(code);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.result;

  let result;
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${code}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`status ${response.status}`);

    const body = await response.json();
    const entry = Array.isArray(body) ? body[0] : null;

    if (entry && entry.Status === 'Success' && Array.isArray(entry.PostOffice) && entry.PostOffice.length) {
      const office = entry.PostOffice[0];
      result = { status: 'valid', city: office.District || office.Block || office.Name, state: office.State };
    } else if (entry && entry.Status === 'Error') {
      result = { status: 'invalid' };
    } else {
      throw new Error('unexpected response');
    }
  } catch (error) {
    // Timeouts/network errors are not cached, so the next try can succeed.
    return { status: 'unverified' };
  }

  cache.set(code, { at: Date.now(), result });
  return result;
};

module.exports = { lookupPincode, PIN_RE };
