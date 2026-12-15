const nodemailer = require('nodemailer');
const config = require('./env');

// Falls back to null (rather than throwing) when SMTP isn't configured, so
// the API keeps working locally/in tests without mail credentials —
// notification.service just logs and skips sending in that case.
let transporter = null;

if (config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    // STARTTLS ports (587/25) need this explicitly, or some servers accept
    // the connection but silently never upgrade to TLS before AUTH.
    requireTLS: !config.SMTP_SECURE,
    auth: {
      user: config.SMTP_USER,
      pass: config.SMTP_PASS.replace(/\s+/g, '')
    }
  });
} else {
  console.warn('[Mailer]: SMTP_HOST/SMTP_USER/SMTP_PASS not set — order status emails will be skipped.');
}

module.exports = transporter;
