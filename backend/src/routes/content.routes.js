const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/content.controller');

// Public: the homepage sections.
router.get('/:section', controller.listPublicPoints);

// Admin management (PRD "Banner and Content — Why Choose Us", P1)
router.get('/admin/list', protect, restrictTo('ADMIN'), controller.adminListPoints);
router.post('/admin', protect, restrictTo('ADMIN'), controller.createPoint);
router.put('/admin/:id', protect, restrictTo('ADMIN'), controller.updatePoint);
router.delete('/admin/:id', protect, restrictTo('ADMIN'), controller.deletePoint);

module.exports = router;
