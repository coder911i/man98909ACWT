const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams gives access to :productId
const { protect } = require('../middleware/auth');
const {
  createReview,
  getProductReviews,
  getMyReview
} = require('../controllers/review.controller');

// List reviews for a product (Public)
router.get('/', getProductReviews);

// Get the logged-in user's own review for this product, if any
router.get('/me', protect, getMyReview);

// Submit a review (Authenticated users only, one per product)
router.post('/', protect, createReview);

module.exports = router;
