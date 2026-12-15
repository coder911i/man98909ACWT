const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/audit.controller');

// Read-only by design: no POST, PUT, PATCH or DELETE exists for audit rows.
router.get('/', protect, restrictTo('ADMIN'), controller.listAuditLogs);

module.exports = router;
