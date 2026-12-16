const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const controller = require('../controllers/cart.controller');

// A cart belongs to the signed-in customer; there is no public view.
router.get('/', protect, controller.getCart);
router.post('/merge', protect, controller.mergeCart);
router.put('/', protect, controller.replaceCart);

module.exports = router;
