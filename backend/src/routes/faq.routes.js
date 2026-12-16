const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/faq.controller');

// Public: the FAQ page.
router.get('/', controller.listPublicFaqs);

// Admin management (PRD "Banner and Content — FAQs", P1)
router.get('/admin', protect, restrictTo('ADMIN'), controller.adminListFaqs);
router.post('/admin', protect, restrictTo('ADMIN'), controller.createFaq);
router.put('/admin/:id', protect, restrictTo('ADMIN'), controller.updateFaq);
router.delete('/admin/:id', protect, restrictTo('ADMIN'), controller.deleteFaq);

module.exports = router;
