const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { getUsers, deleteUser } = require('../controllers/user.controller');

// List all users, with search/role filter and pagination (Admin only)
router.get('/', protect, restrictTo('ADMIN'), getUsers);

// Delete a user (Admin only)
router.delete('/:id', protect, restrictTo('ADMIN'), deleteUser);

module.exports = router;
