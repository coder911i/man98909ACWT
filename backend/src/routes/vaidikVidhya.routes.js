const express = require('express');
const router = express.Router();
const vaidikVidhyaController = require('../controllers/vaidikVidhya.controller');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { contactLimiter } = require('../middleware/rateLimit');

// Submit birth/delivery details for Vaidik Vidhya (Public).
// Reuses the Contact form's rate limiter — same class of endpoint (public,
// unauthenticated, write) and same spam/bot exposure.
router.post('/', contactLimiter, vaidikVidhyaController.submitVaidikVidhyaForm);

// List all submissions, paginated (Admin Only)
router.get('/', protect, restrictTo('ADMIN'), vaidikVidhyaController.getVaidikVidhyaSubmissions);

module.exports = router;
