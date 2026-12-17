const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const controller = require('../controllers/wishlist.controller');

// Every wishlist route belongs to the signed-in customer; there is no public view.
router.get('/', protect, controller.listWishlist);
router.get('/ids', protect, controller.listWishlistIds);
router.post('/:productId', protect, controller.addToWishlist);
router.delete('/:productId', protect, controller.removeFromWishlist);

module.exports = router;
