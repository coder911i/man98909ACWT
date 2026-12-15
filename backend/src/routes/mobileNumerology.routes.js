const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { numerologyLimiter } = require('../middleware/rateLimit');
const controller = require('../controllers/mobileNumerology.controller');

// Customer - signed-in users only
router.get('/options', protect, controller.options);
router.post('/mobile/analyze', protect, numerologyLimiter, controller.analyzeMobileNumber);
router.post('/pin/analyze', protect, numerologyLimiter, controller.analyzePinCode);
router.get('/reports', protect, controller.myReports);
router.get('/reports/:id', protect, controller.getMyReport);

// Admin - rule editor and lead log
router.get('/admin/rules', protect, restrictTo('ADMIN'), controller.adminListRules);
router.post('/admin/rules', protect, restrictTo('ADMIN'), controller.adminCreateRule);
router.put('/admin/rules/:id', protect, restrictTo('ADMIN'), controller.adminUpdateRule);
router.delete('/admin/rules/:id', protect, restrictTo('ADMIN'), controller.adminDeleteRule);
router.get('/admin/reports', protect, restrictTo('ADMIN'), controller.adminListReports);

module.exports = router;
