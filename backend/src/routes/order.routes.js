const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const invoiceController = require('../controllers/invoice.controller');
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { orderConfirmLimiter } = require('../middleware/rateLimit');

// Create a new order (Registered User or Guest)
router.post('/', optionalAuth, orderController.createOrder);

// One-click COD confirmation: the link sent to the customer's phone / email is the credential
// (declared before the /:orderId routes so "confirm" is never read as an order id)
router.get('/confirm/:token', orderConfirmLimiter, orderController.getCodConfirmation);
router.post('/confirm/:token', orderConfirmLimiter, orderController.confirmCodOrder);

// Retrieve authenticated user's order history
router.get('/my-orders', protect, orderController.getMyOrders);

// Customer self-service: only the owner, only before dispatch (cancel / address)
router.post('/:orderId/cancel', protect, orderController.cancelMyOrder);
router.put('/:orderId/address', protect, orderController.updateMyOrderAddress);
router.post('/:orderId/reschedule', protect, orderController.rescheduleMyOrderDelivery);

// Resume a payment the buyer never finished (owner only)
router.post('/:orderId/retry-payment', protect, orderController.retryMyOrderPayment);

// Automated PDF invoice (owner or admin only)
router.get('/:orderId/invoice', protect, invoiceController.downloadInvoice);
router.get('/:orderId/invoice/meta', protect, invoiceController.invoiceMeta);

// Orders whose money still has to go back to the buyer (Admin Only)
router.get('/admin/refunds', protect, restrictTo('ADMIN'), orderController.getRefundQueue);
router.patch('/admin/refunds/:id', protect, restrictTo('ADMIN'), orderController.markRefunded);

// Sales report as CSV, date range inclusive (Admin Only)
router.get('/admin/export', protect, restrictTo('ADMIN'), orderController.exportOrdersCsv);

// List all orders, with search/status filter and pagination (Admin Only)
// PRD H9.4: support can look up orders - that is the job - but cannot refund or delete.
router.get('/', protect, restrictTo('ADMIN', 'SUPPORT'), orderController.getAllOrders);

// Permanently delete several orders at once - body { orderIds: [...] } (Admin Only)
router.post('/bulk-delete', protect, restrictTo('ADMIN'), orderController.deleteOrders);

// Permanently delete one order (Admin Only). Frees the products it was holding.
router.delete('/:orderId', protect, restrictTo('ADMIN'), orderController.deleteOrder);

// Add a tracking timeline event to an order (Admin Only)
router.post('/:orderId/tracking', protect, restrictTo('ADMIN', 'SUPPORT'), orderController.addTrackingUpdate);

// Push an order to Shiprocket to create its shipment (Admin Only)
router.post('/:orderId/shiprocket/create', protect, restrictTo('ADMIN'), orderController.createShipment);

// View order-status email delivery history — sent/failed/skipped per recipient (Admin Only)
router.get('/:orderId/email-logs', protect, restrictTo('ADMIN', 'SUPPORT'), orderController.getOrderEmailLogs);

// Get tracking timeline history for an order (Public / Guest / User)
router.get('/:orderId/tracking', orderController.getOrderTrackingTimeline);

module.exports = router;
