const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams gives access to :productId
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { getFaqs, replaceFaqs } = require('../controllers/productFaq.controller');

// A product's FAQs, in display order (Public; an admin token also sees them for hidden products)
router.get('/', optionalAuth, getFaqs);

// Replace the product's whole FAQ list with the one sent, in that order (Admin only)
router.put('/', protect, restrictTo('ADMIN'), replaceFaqs);

module.exports = router;
