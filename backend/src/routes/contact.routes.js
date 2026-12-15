const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contact.controller');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { contactLimiter } = require('../middleware/rateLimit');

// Submit the "Contact Us" form (Public)
router.post('/', contactLimiter, contactController.submitContactForm);

// List all submissions, paginated (Admin Only)
router.get('/', protect, restrictTo('ADMIN'), contactController.getAllContactSubmissions);

module.exports = router;
