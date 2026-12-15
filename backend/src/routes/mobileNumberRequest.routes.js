const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { contactLimiter } = require('../middleware/rateLimit');
const controller = require('../controllers/mobileNumberRequest.controller');

// Public: the Mobile Number Customization form (same rate limit as the other public forms)
router.post('/', contactLimiter, controller.submitRequest);

// Admin
router.get('/', protect, restrictTo('ADMIN'), controller.listRequests);
router.patch('/:id', protect, restrictTo('ADMIN'), controller.updateRequest);

module.exports = router;
