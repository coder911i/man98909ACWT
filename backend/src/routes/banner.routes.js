const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/banner.controller');

// Public: the homepage hero.
router.get('/', controller.listPublicBanners);

// Admin management (PRD "Banner and Content", P1)
router.get('/admin', protect, restrictTo('ADMIN'), controller.adminListBanners);
router.post('/admin', protect, restrictTo('ADMIN'), controller.createBanner);
router.put('/admin/:id', protect, restrictTo('ADMIN'), controller.updateBanner);
router.delete('/admin/:id', protect, restrictTo('ADMIN'), controller.deleteBanner);

module.exports = router;
