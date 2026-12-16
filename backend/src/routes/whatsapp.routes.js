const express = require('express');
const router = express.Router();
const { verifyWebhook, receiveWebhook } = require('../controllers/whatsappWebhook.controller');

// PRD B1 / H9.5. Public by necessity — Meta calls these — but the POST is
// signature-verified, which is what makes "public" safe.
router.get('/webhook', verifyWebhook);
router.post('/webhook', receiveWebhook);

module.exports = router;
