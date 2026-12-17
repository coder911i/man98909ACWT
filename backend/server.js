const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const config = require('./src/config/env');
const routes = require('./src/routes');
const errorHandler = require('./src/middleware/errorHandler');
const { prepareUploads } = require('./src/services/uploadsStorage');

const app = express();

// Behind a reverse proxy (nginx/Apache/PM2) in production, so req.ip and
// the `secure` cookie flag reflect the original client connection.
if (config.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

const allowedOrigins = config.FRONTEND_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Explicit origin allowlist + credentials:true — required for the
// HttpOnly refresh-token cookie to be sent/set cross-origin. A wildcard
// origin is never valid alongside credentials (browsers reject it too).
app.use(
  cors((req, callback) => {
    // PayU redirects the buyer's browser to these routes via a cross-origin
    // form POST from test.payu.in/secure.payu.in after checkout. That's a
    // top-level navigation (no cookies, no JS reading the response), not a
    // credentialed XHR, so it's exempt from the allowlist below — otherwise
    // the postback would be rejected before it ever reaches the controller.
    if (req.path.startsWith('/api/v1/payments/payu/')) {
      return callback(null, { origin: true, credentials: false });
    }

    const origin = req.headers.origin;
    // No Origin header = same-origin or a non-browser client; allow it.
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true, credentials: true });
    }
    const error = new Error('Not allowed by CORS');
    error.statusCode = 403;
    return callback(error);
  })
);

// The raw bytes are kept alongside the parsed body because the WhatsApp webhook
// signature is an HMAC of the exact payload Meta sent. Re-serialising the parsed
// object would change key order and whitespace, and the signature would never
// match.
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Security headers — applied to every response.
app.use((req, res, next) => {
  // Prevent MIME-type sniffing.
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Prevent clickjacking — only same-origin framing allowed.
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  // Baseline CSP: allow same-origin, plus Google Fonts and our image domains.
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com https://fonts.googleapis.com; " +
    "img-src 'self' data: https:; " +
    "connect-src 'self' https://astrologicalsolutions.astrologicalsolutions.in wss:; " +
    "frame-ancestors 'self';"
  );
  // Referrer policy.
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // HSTS in production only (avoid breaking local dev with self-signed certs).
  if (config.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// dotfiles must be set explicitly: by default Express still serves files that sit inside a
// dot-folder, and uploads/.tmp holds videos that are still arriving or not yet checked.
const uploadsStaticOptions = { dotfiles: 'ignore' };
app.use('/uploads', express.static(config.UPLOADS_DIR, uploadsStaticOptions));
// With UPLOADS_DIR pointed elsewhere, still serve the few files committed inside the repo's own uploads folder.
if (config.UPLOADS_DIR !== config.BUNDLED_UPLOADS_DIR) {
  app.use('/uploads', express.static(config.BUNDLED_UPLOADS_DIR, uploadsStaticOptions));
}

app.use('/postman', express.static(path.join(__dirname, 'postman')));


app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

app.use('/api/v1', routes);

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to Astrologer Web Backend API',
    docs: '/api/v1/health'
  });
});

app.use(errorHandler);

// Only bind a port when run directly (`node server.js` / `npm start`) —
// not when required by the test suite, which just needs the `app` export.
if (require.main === module) {
  const PORT = config.PORT || 5000;
  const server = app.listen(PORT, () => {
    console.log(`Server running in ${config.NODE_ENV} mode on port ${PORT}`);
    console.log(`API root endpoint: http://localhost:${PORT}/api/v1`);
  });

  // Report where images are stored and make sure that place survives a deploy.
  prepareUploads({
    uploadsDir: config.UPLOADS_DIR,
    bundledDir: config.BUNDLED_UPLOADS_DIR,
    appRoot: __dirname,
    nodeEnv: config.NODE_ENV
  });

  // Log and keep serving — a single unhandled rejection in one request
  // shouldn't take down every other in-flight connection. Restarting the
  // whole process here also re-triggers `postinstall`/deploy overhead on
  // hosts that auto-restart crashed processes.
  process.on('unhandledRejection', (err) => {
    console.error(`Unhandled Rejection Error: ${err.message}`, err.stack);
  });
}

module.exports = app;
