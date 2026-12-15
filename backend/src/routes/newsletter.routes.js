const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/newsletter.controller');

// Public: footer form and campaign unsubscribe links
router.post('/', controller.subscribe);
router.get('/unsubscribe', controller.unsubscribeByEmail);

// Admin
router.get('/admin', protect, restrictTo('ADMIN'), controller.adminListSubscribers);
router.patch('/admin/:id/unsubscribe', protect, restrictTo('ADMIN'), controller.adminUnsubscribe);

module.exports = router;
