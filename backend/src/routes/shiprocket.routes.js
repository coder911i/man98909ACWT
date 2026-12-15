const express = require('express');
const router = express.Router();
const shiprocketWebhookController = require('../controllers/shiprocketWebhook.controller');

// Public and unauthenticated by design: Shiprocket's servers POST here
// directly, with no JWT attached. Authenticity is verified via the
// x-api-key header against SHIPROCKET_WEBHOOK_SECRET (see the controller).
router.post('/webhook', shiprocketWebhookController.handleWebhook);

module.exports = router;
