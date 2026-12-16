const express = require('express');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');

// Both routes are public and unauthenticated by design: PayU redirects the
// buyer's browser here directly via a server-side POST (surl/furl) after
// checkout, with no JWT attached. The postback hash is what authenticates
// the request as genuinely coming from PayU (see payu.service.js).
router.post('/payu/success', paymentController.handleSuccess);
router.post('/payu/failure', paymentController.handleFailure);

// PRD H6.9: payment reconciliation. Admin only - it is the shop's money.
router.get(
  '/admin/reconciliation',
  protect,
  restrictTo('ADMIN'),
  require('../controllers/paymentReconciliation.controller').getReconciliation
);

module.exports = router;
