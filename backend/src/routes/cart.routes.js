const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const controller = require('../controllers/cart.controller');

// A cart belongs to the signed-in customer; there is no public view.
router.get('/', protect, controller.getCart);
// PRD H10.3 - the client tells us the cart page was opened. Only the browser knows
// that someone looked and left; without this the abandonment KPI is unanswerable.
router.post('/viewed', protect, controller.markCartViewed);
router.post('/merge', protect, controller.mergeCart);
router.put('/', protect, controller.replaceCart);

module.exports = router;
