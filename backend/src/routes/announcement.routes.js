const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/announcement.controller');

// Public: what the top bar should show right now
router.get('/', controller.getActiveAnnouncements);

// Admin
router.get('/admin', protect, restrictTo('ADMIN'), controller.adminListAnnouncements);
router.post('/admin', protect, restrictTo('ADMIN'), controller.adminCreateAnnouncement);
router.put('/admin/:id', protect, restrictTo('ADMIN'), controller.adminUpdateAnnouncement);
router.delete('/admin/:id', protect, restrictTo('ADMIN'), controller.adminDeleteAnnouncement);

module.exports = router;
