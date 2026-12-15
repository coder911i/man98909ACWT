const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  updateReview,
  deleteReview,
  getAllReviews
} = require('../controllers/review.controller');

// List all reviews across products (Admin only)
router.get('/', protect, restrictTo('ADMIN'), getAllReviews);

// Update own review (Authenticated — owner only)
router.put('/:id', protect, updateReview);

// Delete a review (Authenticated — owner or Admin)
router.delete('/:id', protect, deleteReview);

module.exports = router;
