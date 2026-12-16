const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { pincodeLimiter } = require('../middleware/rateLimit');
const controller = require('../controllers/settings.controller');

// Public: charges shown on the checkout, and the PIN-code lookup
router.get('/checkout', controller.getPublicCheckoutSettings);
// PRD B5: the WhatsApp contact details an admin can edit, and the "Why Choose Us"
// copy. Public because the footer needs them without a login.
router.get('/public', controller.getPublicSettings);
router.get('/pincode/:pin', pincodeLimiter, controller.checkPincode);

// Admin: read everything (including the blocked PIN codes) and edit the charges
router.get('/admin/checkout', protect, restrictTo('ADMIN'), controller.getAdminCheckoutSettings);
router.put('/admin/checkout', protect, restrictTo('ADMIN'), controller.updateCheckoutSettings);

module.exports = router;
