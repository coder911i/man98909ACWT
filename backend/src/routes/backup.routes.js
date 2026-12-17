const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { createBackup, restoreBackup } = require('../controllers/backup.controller');

// PRD B4 / H6.17. Admin only: a backup contains personal data.
router.post('/', protect, restrictTo('ADMIN'), createBackup);
router.post('/restore', protect, restrictTo('ADMIN'), restoreBackup);

module.exports = router;
