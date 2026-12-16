const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/return.controller');

// Customer
router.post('/', protect, controller.createReturn);
router.get('/my', protect, controller.listMyReturns);

// Admin
router.get('/', protect, restrictTo('ADMIN'), controller.listReturns);
router.patch('/:id', protect, restrictTo('ADMIN'), controller.decideReturn);

module.exports = router;
