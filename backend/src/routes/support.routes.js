const express = require('express');
const router = express.Router();
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const controller = require('../controllers/support.controller');

// Raising a ticket works for guests too — see the controller comment.
router.post('/', optionalAuth, controller.createTicket);

// Customer
router.get('/my', protect, controller.listMyTickets);
router.get('/:id', protect, controller.getTicket);
router.post('/:id/reply', protect, controller.replyToTicket);

// Admin
// PRD H9.4: answering tickets is exactly what a support account is for.
router.get('/', protect, restrictTo('ADMIN', 'SUPPORT'), controller.listTickets);
router.patch('/:id', protect, restrictTo('ADMIN', 'SUPPORT'), controller.setTicketStatus);

module.exports = router;
