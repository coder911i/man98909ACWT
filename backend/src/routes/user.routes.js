const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { getUsers, deleteUser, updateUserRole, exportUsersCsv } = require('../controllers/user.controller');

// List all users, with search/role filter and pagination (Admin only)
router.get('/', protect, restrictTo('ADMIN'), getUsers);

// Customer report as CSV (Admin only)
router.get('/admin/export', protect, restrictTo('ADMIN'), exportUsersCsv);

// Delete a user (Admin only)
router.delete('/:id', protect, restrictTo('ADMIN'), deleteUser);

// Role changes are high-value: guarded server-side and audited (Admin only)
router.patch('/:id/role', protect, restrictTo('ADMIN'), updateUserRole);

module.exports = router;
