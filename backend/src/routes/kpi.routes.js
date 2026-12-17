const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { getKpi } = require('../controllers/kpi.controller');

// PRD H10: the admin KPI view. Admin only — these are business numbers.
router.get('/', protect, restrictTo('ADMIN'), getKpi);

module.exports = router;
