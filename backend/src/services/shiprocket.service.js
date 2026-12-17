const shiprocket = require('../config/shiprocket');

class ShiprocketError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.statusCode = statusCode;
  }
}

// Cached in memory rather than the DB — a single token is shared by every
// request this process handles, and it's cheap to re-fetch on restart.
// Shiprocket tokens are valid ~10 days; refreshed a day early to stay safe.
let cachedToken = null;
// The shared client is imported under a different name: this file already has a
// `request` of its own, which wraps it with Shiprocket's auth and error shape.
const { request: httpRequest, HttpError } = require('../utils/httpClient');

let cachedTokenExpiresAt = 0;

const request = async (path, { method = 'GET', body, token, skipAuth = false } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (!skipAuth) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    // Timeout and bounded retry live in the shared client, so a stalled Shiprocket
    // cannot hold a request handler open and a 5xx gets one more chance.
    response = await httpRequest(`${shiprocket.BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (error) {
    if (error instanceof HttpError) {
      // A vendor 5xx is our problem to report as 502; a 4xx is a bad request.
      throw new ShiprocketError(
        error.message,
        error.status && error.status >= 500 ? 502 : 400
      );
    }
    throw error;
  }

  const data = await response.json().catch(() => ({}));
  return data;
};

/**
 * Logs in with the Shiprocket API user (Settings > API > API Users) and
 * caches the bearer token for reuse across requests.
 */
const getToken = async () => {
  if (cachedToken && Date.now() < cachedTokenExpiresAt) {
    return cachedToken;
  }

  if (!shiprocket.EMAIL || !shiprocket.PASSWORD) {
    throw new ShiprocketError('Shiprocket API credentials are not configured', 500);
  }

  const data = await request('/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: { email: shiprocket.EMAIL, password: shiprocket.PASSWORD }
  });

  if (!data.token) {
    throw new ShiprocketError('Shiprocket login did not return a token', 502);
  }

  cachedToken = data.token;
  cachedTokenExpiresAt = Date.now() + 9 * 24 * 60 * 60 * 1000;
  return cachedToken;
};

// Wraps `request` with a single retry after a fresh login, in case the
// cached token expired early or was revoked from the Shiprocket dashboard.
const authedRequest = async (path, options = {}) => {
  const token = await getToken();
  try {
    return await request(path, { ...options, token });
  } catch (error) {
    if (error.statusCode !== 401 && error.statusCode !== 403) {
      throw error;
    }
    cachedToken = null;
    const freshToken = await getToken();
    return request(path, { ...options, token: freshToken });
  }
};

const formatOrderDate = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const splitName = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/);
  return {
    firstName: parts[0] || 'Customer',
    lastName: parts.slice(1).join(' ') || '.'
  };
};

/**
 * Creates an order + shipment in Shiprocket ("adhoc" order — no separate
 * create-then-confirm step) from one of our Order rows.
 *
 * Expects `order` loaded with its `address` and `orderItems` relations, plus
 * `customerEmail` resolved by the caller (registered user email or guest
 * email, since that lookup differs by order type).
 */
const createShipmentOrder = async (order, customerEmail) => {
  if (!shiprocket.PICKUP_LOCATION) {
    throw new ShiprocketError('SHIPROCKET_PICKUP_LOCATION is not configured', 500);
  }

  const { address, orderItems } = order;
  const { firstName, lastName } = splitName(address.fullName);

  const payload = {
    order_id: order.orderNumber,
    order_date: formatOrderDate(order.createdAt),
    pickup_location: shiprocket.PICKUP_LOCATION,
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: [address.line1, address.line2].filter(Boolean).join(', '),
    billing_address_2: address.landmark || '',
    billing_city: address.city,
    billing_pincode: address.pincode,
    billing_state: address.state,
    billing_country: 'India',
    billing_email: customerEmail,
    billing_phone: address.phone,
    shipping_is_billing: true,
    order_items: orderItems.map((item) => ({
      name: item.productName,
      sku: item.productId,
      units: item.quantity,
      selling_price: Number(item.unitPrice)
    })),
    payment_method: order.paymentMethod === 'cod' ? 'COD' : 'Prepaid',
    // For COD with an advance, the courier collects only the balance; the advance
    // is listed as a discount so the order value still adds up.
    sub_total: Number(order.total) - Number(order.advanceAmount || 0),
    shipping_charges: Number(order.shippingFee || 0),
    transaction_charges: Number(order.codFee || 0),
    total_discount: Number(order.discountAmount || 0) + Number(order.prepaidDiscount || 0) + Number(order.advanceAmount || 0),
    length: shiprocket.DEFAULT_LENGTH_CM,
    breadth: shiprocket.DEFAULT_BREADTH_CM,
    height: shiprocket.DEFAULT_HEIGHT_CM,
    weight: shiprocket.DEFAULT_WEIGHT_KG
  };

  const data = await authedRequest('/orders/create/adhoc', { method: 'POST', body: payload });

  if (!data.order_id || !data.shipment_id) {
    throw new ShiprocketError(data.message || 'Shiprocket did not return an order/shipment id', 502);
  }

  return {
    shiprocketOrderId: String(data.order_id),
    shiprocketShipmentId: String(data.shipment_id),
    status: data.status
  };
};

/**
 * Is the buyer's PIN served by any courier, and in how many days? Used at checkout.
 * Resolves to { serviceable, minDays, maxDays } or null when the answer is unknown
 * (not configured, or Shiprocket did not answer) - callers must treat null as "unknown",
 * never as "not serviceable".
 */
const checkServiceability = async (deliveryPostcode, { cod = false, weight } = {}) => {
  if (!shiprocket.PICKUP_POSTCODE || !shiprocket.EMAIL || !shiprocket.PASSWORD) return null;

  const params = new URLSearchParams({
    pickup_postcode: shiprocket.PICKUP_POSTCODE,
    delivery_postcode: String(deliveryPostcode),
    cod: cod ? '1' : '0',
    weight: String(weight || shiprocket.DEFAULT_WEIGHT_KG)
  });
  const data = await authedRequest(`/courier/serviceability/?${params.toString()}`);

  // Shiprocket answers 200 with no couriers when the PIN is not served.
  const couriers = data?.data?.available_courier_companies;
  if (!Array.isArray(couriers)) {
    return data?.status === 404 || data?.status_code === 404 ? { serviceable: false, minDays: null, maxDays: null } : null;
  }
  const days = couriers.map((c) => Number(c.estimated_delivery_days)).filter((n) => Number.isFinite(n) && n > 0);
  return {
    serviceable: couriers.length > 0,
    minDays: days.length ? Math.min(...days) : null,
    maxDays: days.length ? Math.max(...days) : null
  };
};

/**
 * Live tracking status for a shipment by AWB code (courier tracking number).
 */
const trackByAwb = async (awbCode) => {
  const data = await authedRequest(`/courier/track/awb/${encodeURIComponent(awbCode)}`);
  return data?.tracking_data;
};

module.exports = {
  ShiprocketError,
  createShipmentOrder,
  checkServiceability,
  trackByAwb
};
