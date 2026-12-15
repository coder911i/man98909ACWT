const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  updateOptionGroup,
  deleteOptionGroup
} = require('../controllers/productOption.controller');

// Update an option group's fields and replace its choices (Admin only)
router.put('/:groupId', protect, restrictTo('ADMIN'), updateOptionGroup);

// Delete an option group (Admin only)
router.delete('/:groupId', protect, restrictTo('ADMIN'), deleteOptionGroup);

module.exports = router;
