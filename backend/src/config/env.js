const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';

const requiredEnvVars = [
  'DATABASE_URL',
  'JWT_SECRET',
  'PAYU_MERCHANT_KEY',
  'PAYU_MERCHANT_SALT',
  'PAYU_SURL',
  'PAYU_FURL'
];

const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

if (missingEnvVars.length > 0) {
  console.warn(`[WARNING] Missing environment variables: ${missingEnvVars.join(', ')}`);
}

// A weak/missing/default JWT secret is a total auth bypass — refuse to
// boot in production rather than silently signing tokens with something
// guessable. In development we warn instead, so local setup isn't blocked.
const jwtSecret = process.env.JWT_SECRET;
const isWeakSecret = !jwtSecret || jwtSecret.length < 32 || jwtSecret === 'fallback_secret';

if (isWeakSecret) {
  const message =
    '[SECURITY] JWT_SECRET is missing or too short (minimum 32 characters). ' +
    'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'base64url\'))"';

  if (NODE_ENV === 'production') {
    throw new Error(message);
  }
  console.warn(message);
}

module.exports = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL,

  JWT_SECRET: jwtSecret,
  JWT_ACCESS_EXPIRATION: process.env.JWT_ACCESS_EXPIRATION || '15m',
  JWT_REFRESH_EXPIRATION: process.env.JWT_REFRESH_EXPIRATION || '7d',

  // Comma-separated list of exact origins allowed to make credentialed
  // (cookie-bearing) cross-origin requests. No wildcard is ever accepted
  // when credentials are involved (browsers reject it outright anyway).
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3001',
  // Only needed if the API and frontend are on different subdomains of the
  // same registrable domain (e.g. api.example.com + example.com) and the
  // refresh cookie needs to be shared between them. Leave unset otherwise.
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || '',

  // "test" (default) talks to test.payu.in with the sandbox key/salt from
  // the PayU dashboard; "production" switches to secure.payu.in.
  PAYU_MODE: process.env.PAYU_MODE || 'test',
  PAYU_MERCHANT_KEY: process.env.PAYU_MERCHANT_KEY,
  PAYU_MERCHANT_SALT: process.env.PAYU_MERCHANT_SALT,
  // OAuth Client ID/Secret from the PayU dashboard — only needed for the
  // Payment Links / split-settlement REST APIs, not the hosted-checkout
  // hash flow used by createOrder/verifyAndCompleteOrder below.
  PAYU_CLIENT_ID: process.env.PAYU_CLIENT_ID,
  // Google Identity Services client ID. The same value is set as
  // REACT_APP_GOOGLE_CLIENT_ID on the frontend; the backend uses it as the
  // required audience when verifying every sign-in token.
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  PAYU_CLIENT_SECRET: process.env.PAYU_CLIENT_SECRET,
  // Where PayU redirects the buyer's browser (via a server-side POST) after
  // payment. Must be publicly reachable API routes, not frontend pages.
  PAYU_SURL: process.env.PAYU_SURL,
  PAYU_FURL: process.env.PAYU_FURL,
  CDN_URL: process.env.CDN_URL || '',

  // Where uploaded images (products, subcategories, consultants, services,
  // product-on-demand) are written and served from. The default is the
  // `uploads` folder inside the app, which a deploy that replaces the app
  // folder deletes (uploads are not in git). Set UPLOADS_DIR to an absolute
  // path OUTSIDE the deployed folder so images survive redeploys.
  UPLOADS_DIR: process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(__dirname, '..', '..', 'uploads'),
  // The `uploads` folder that ships inside the repo (a few files are committed).
  BUNDLED_UPLOADS_DIR: path.join(__dirname, '..', '..', 'uploads'),

  // Shiprocket API user (Settings > API > API Users), not the dashboard
  // login. Used to fetch a bearer token for the order/shipment/tracking calls.
  SHIPROCKET_EMAIL: process.env.SHIPROCKET_EMAIL,
  SHIPROCKET_PASSWORD: process.env.SHIPROCKET_PASSWORD,
  // Pickup address nickname from Settings > Company > Pickup Addresses.
  SHIPROCKET_PICKUP_LOCATION: process.env.SHIPROCKET_PICKUP_LOCATION,
  SHIPROCKET_DEFAULT_WEIGHT_KG: parseFloat(process.env.SHIPROCKET_DEFAULT_WEIGHT_KG || '0.5'),
  SHIPROCKET_DEFAULT_LENGTH_CM: parseFloat(process.env.SHIPROCKET_DEFAULT_LENGTH_CM || '15'),
  SHIPROCKET_DEFAULT_BREADTH_CM: parseFloat(process.env.SHIPROCKET_DEFAULT_BREADTH_CM || '10'),
  SHIPROCKET_DEFAULT_HEIGHT_CM: parseFloat(process.env.SHIPROCKET_DEFAULT_HEIGHT_CM || '5'),
  // Verifies the `x-api-key` header Shiprocket sends on webhook pushes.
  SHIPROCKET_WEBHOOK_SECRET: process.env.SHIPROCKET_WEBHOOK_SECRET,
  // PIN code the parcels ship from. When set (with the API user above), checkout asks Shiprocket
  // whether a courier serves the buyer's PIN and how many days it takes. Unset = admin settings only.
  SHIPROCKET_PICKUP_POSTCODE: process.env.SHIPROCKET_PICKUP_POSTCODE,

  // Customer messages (order confirmation, COD confirm link, status updates).
  //   off            - send nothing (default)
  //   console        - print the message to the server log (local testing, refused in production)
  //   whatsapp_cloud - WhatsApp Business Cloud API (Meta); templates must be approved first
  MESSAGING_DRIVER: (process.env.MESSAGING_DRIVER || 'off').toLowerCase(),
  WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN,
  WHATSAPP_API_VERSION: process.env.WHATSAPP_API_VERSION || 'v21.0',
  WHATSAPP_TEMPLATE_LANGUAGE: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en',
  // Names of the approved templates. A message type with no template name is simply not sent.
  WHATSAPP_TEMPLATE_ORDER_CONFIRMED: process.env.WHATSAPP_TEMPLATE_ORDER_CONFIRMED,
  WHATSAPP_TEMPLATE_COD_CONFIRM: process.env.WHATSAPP_TEMPLATE_COD_CONFIRM,
  WHATSAPP_TEMPLATE_ORDER_STATUS: process.env.WHATSAPP_TEMPLATE_ORDER_STATUS,
  // PRD H9.5 / B1 - the inbound webhook. The verify token is what Meta echoes
  // back when the URL is first saved; the app secret is what signs every later
  // delivery, so an unsigned POST is not from Meta.
  WHATSAPP_VERIFY_TOKEN: process.env.WHATSAPP_VERIFY_TOKEN,
  WHATSAPP_APP_SECRET: process.env.WHATSAPP_APP_SECRET,

  // Order status emails (SMTP)
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  // true = implicit TLS (port 465). false = STARTTLS, negotiated on connect
  // (port 587/25) — do not set true for port 587 or the handshake will fail.
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  SMTP_FROM: process.env.SMTP_FROM || process.env.SMTP_USER,
  // OTP / SMS. SMS_DRIVER: "msg91" for real SMS, "console" (default) prints the
  // OTP in the server log for local testing - refused in production.
  SMS_DRIVER: (process.env.SMS_DRIVER || 'console').toLowerCase(),
  // Mobile OTP verification of customers at login / sign-up. OFF by default: customers sign in
  // with email + password only. Set PHONE_OTP_REQUIRED=true to switch the OTP step back on
  // (nothing else needs changing - the OTP code, endpoints and screens are all still in place).
  PHONE_OTP_REQUIRED: process.env.PHONE_OTP_REQUIRED === 'true',
  MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
  MSG91_OTP_TEMPLATE_ID: process.env.MSG91_OTP_TEMPLATE_ID,

  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'support@astrologicalsolutions.in'
};
