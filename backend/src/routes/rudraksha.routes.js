const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { rudrakshaLimiter } = require('../middleware/rateLimit');
const controller = require('../controllers/rudraksha.controller');

// Public - the goals for the form's drop-down (static data)
router.get('/options', controller.options);

// Customer - signed-in users only
router.post('/calculate', protect, rudrakshaLimiter, controller.calculate);
router.get('/reports', protect, controller.myReports);
router.get('/reports/:id', protect, controller.getMyReport);

// Admin - lead log
router.get('/admin/reports', protect, restrictTo('ADMIN'), controller.adminListReports);

module.exports = router;
