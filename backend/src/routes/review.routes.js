const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  updateReview,
  deleteReview,
  getAllReviews,
  getLatestReviews
} = require('../controllers/review.controller');

// Recent reviews across products, for the homepage (public). Declared before
// the admin list so the literal "latest" is never mistaken for a review id.
router.get('/latest', getLatestReviews);

// List all reviews across products (Admin only)
router.get('/', protect, restrictTo('ADMIN'), getAllReviews);

// Update own review (Authenticated — owner only)
router.put('/:id', protect, updateReview);

// Delete a review (Authenticated — owner or Admin)
router.delete('/:id', protect, deleteReview);

module.exports = router;
