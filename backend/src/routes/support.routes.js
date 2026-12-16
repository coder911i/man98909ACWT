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
router.get('/', protect, restrictTo('ADMIN'), controller.listTickets);
router.patch('/:id', protect, restrictTo('ADMIN'), controller.setTicketStatus);

module.exports = router;
