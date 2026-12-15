const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams gives access to :productId
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  createOptionGroup,
  getOptionGroups
} = require('../controllers/productOption.controller');

// Create an option group with choices for a product (Admin only)
router.post('/', protect, restrictTo('ADMIN'), createOptionGroup);

// List option groups for a product (Public)
router.get('/', getOptionGroups);

module.exports = router;
