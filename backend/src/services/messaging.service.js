/**
 * Customer messages on the phone: order confirmation, the one-click "confirm your COD order" link,
 * and status updates (packed, shipped, out for delivery, delivered ...).
 *
 *  - MESSAGING_DRIVER=off (default)  nothing is sent.
 *  - MESSAGING_DRIVER=console        the message is printed to the server log (testing only, never in production).
 *  - MESSAGING_DRIVER=whatsapp_cloud WhatsApp Business Cloud API. A business can start a conversation only
 *                                    with an APPROVED TEMPLATE, so each message type has its own template
 *                                    (WHATSAPP_TEMPLATE_*). A type with no template name is simply not sent.
 *
 * Templates take positional text parameters, in this order:
 *   ORDER_CONFIRMED : {{1}} customer name, {{2}} order number, {{3}} total (e.g. "Rs 2344.99")
 *   COD_CONFIRM     : {{1}} customer name, {{2}} order number, {{3}} confirmation link
 *   ORDER_STATUS    : {{1}} order number,  {{2}} status text (e.g. "Out for Delivery")
 *
 * Messages are best effort: nothing here ever throws, so a messaging outage can never fail an order.
 */
const config = require('../config/env');

const TYPES = {
  ORDER_CONFIRMED: 'ORDER_CONFIRMED',
  COD_CONFIRM: 'COD_CONFIRM',
  ORDER_STATUS: 'ORDER_STATUS'
};

const templateNameOf = (type) =>
  ({
    [TYPES.ORDER_CONFIRMED]: config.WHATSAPP_TEMPLATE_ORDER_CONFIRMED,
    [TYPES.COD_CONFIRM]: config.WHATSAPP_TEMPLATE_COD_CONFIRM,
    [TYPES.ORDER_STATUS]: config.WHATSAPP_TEMPLATE_ORDER_STATUS
  })[type];

const TEXTS = {
  [TYPES.ORDER_CONFIRMED]: ([name, number, total]) => `Hi ${name}, your order ${number} (${total}) has been confirmed. Thank you for shopping with Astro Logical Solutions.`,
  [TYPES.COD_CONFIRM]: ([name, number, link]) => `Hi ${name}, please confirm your Cash on Delivery order ${number}: ${link}`,
  [TYPES.ORDER_STATUS]: ([number, status]) => `Order ${number}: ${status}`
};

/** Digits only, with the country code, as WhatsApp expects ("919876543210"). null when it is not a mobile number. */
const toWhatsAppNumber = (phone) => {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
};

const sendViaWhatsAppCloud = async (type, to, params) => {
  const template = templateNameOf(type);
  if (!template) return { sent: false, skipped: `no template configured for ${type}` };
  if (!config.WHATSAPP_PHONE_NUMBER_ID || !config.WHATSAPP_ACCESS_TOKEN) {
    return { sent: false, skipped: 'WhatsApp is not configured' };
  }

  const url = `https://graph.facebook.com/${config.WHATSAPP_API_VERSION}/${config.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: template,
        language: { code: config.WHATSAPP_TEMPLATE_LANGUAGE },
        components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text: String(text) })) }]
      }
    }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    return { sent: false, error: body?.error?.message || `WhatsApp API answered ${response.status}` };
  }
  return { sent: true, driver: 'whatsapp_cloud' };
};

/**
 * @param {string} type one of TYPES
 * @param {string} phone the customer's mobile number in any common format
 * @param {string[]} params the template parameters (see the top of this file)
 * @returns {Promise<{sent:boolean, skipped?:string, error?:string, driver?:string}>}
 */
const sendMessage = async (type, phone, params) => {
  try {
    const driver = config.MESSAGING_DRIVER;
    if (driver === 'off') return { sent: false, skipped: 'messaging is switched off' };

    const to = toWhatsAppNumber(phone);
    if (!to) return { sent: false, skipped: 'no valid mobile number' };

    if (driver === 'console') {
      if (config.NODE_ENV === 'production') return { sent: false, skipped: 'console messaging is not allowed in production' };
      // The console driver exists to print the message in development; that is
      // its entire job, so this log is behaviour, not debug noise.
      console.log(`[Messaging:console] to ${to}: ${TEXTS[type](params)}`);
      return { sent: true, driver: 'console' };
    }
    if (driver === 'whatsapp_cloud') return await sendViaWhatsAppCloud(type, to, params);

    return { sent: false, skipped: `unknown MESSAGING_DRIVER "${driver}"` };
  } catch (error) {
    console.error(`[Messaging] ${type} failed:`, error.message);
    return { sent: false, error: error.message };
  }
};

const money = (value) => `Rs ${Number(value).toFixed(2)}`;
const firstName = (order) => String(order.address?.fullName || order.guestName || order.user?.name || 'there').split(' ')[0];
const phoneOf = (order) => order.address?.phone || order.guestPhone || order.user?.phone;

const sendOrderConfirmed = (order) => sendMessage(TYPES.ORDER_CONFIRMED, phoneOf(order), [firstName(order), order.orderNumber, money(order.total)]);
const sendCodConfirmRequest = (order, link) => sendMessage(TYPES.COD_CONFIRM, phoneOf(order), [firstName(order), order.orderNumber, link]);
const sendOrderStatus = (order, statusLabel) => sendMessage(TYPES.ORDER_STATUS, phoneOf(order), [order.orderNumber, statusLabel]);

module.exports = { TYPES, toWhatsAppNumber, sendMessage, sendOrderConfirmed, sendCodConfirmRequest, sendOrderStatus };
