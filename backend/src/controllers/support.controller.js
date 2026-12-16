const { SupportTicket, SupportMessage } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

const MAX_SUBJECT = 200;
const MAX_BODY = 4000;
const VALID_STATUS = ['open', 'pending', 'resolved', 'closed'];

const clean = (value, max) => String(value || '').trim().slice(0, max);

/**
 * POST /support — raise a ticket.
 *
 * Open to guests as well as signed-in customers: the PRD asks for a support
 * entry point, and forcing a login to report a problem loses the report.
 */
const createTicket = async (req, res, next) => {
  try {
    const subject = clean(req.body && req.body.subject, MAX_SUBJECT);
    const body = clean(req.body && req.body.message, MAX_BODY);
    const email = clean((req.body && req.body.email) || (req.user && req.user.email), 190);

    if (subject.length < 4) return errorResponse(res, 'Please give the ticket a subject (at least 4 characters)', 400);
    if (body.length < 10) return errorResponse(res, 'Please describe the issue (at least 10 characters)', 400);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return errorResponse(res, 'A valid email address is required so we can reply', 400);
    }

    const ticket = await SupportTicket.create({
      data: {
        userId: req.user ? req.user.id : null,
        email,
        name: req.user ? req.user.name || null : clean(req.body && req.body.name, 150) || null,
        subject,
        orderId: clean(req.body && req.body.orderId, 64) || null,
        status: 'open',
        messages: {
          create: [{ authorRole: 'customer', authorId: req.user ? req.user.id : null, body }]
        }
      },
      include: { messages: true }
    });

    return successResponse(res, 'Ticket raised', { ticket }, 201);
  } catch (error) {
    return next(error);
  }
};

/** GET /support/my — the customer's own tickets. */
const listMyTickets = async (req, res, next) => {
  try {
    const tickets = await SupportTicket.findMany({
      where: { userId: req.user.id },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      include: { messages: { orderBy: { createdAt: 'asc' } } }
    });
    return successResponse(res, 'Tickets retrieved', { tickets });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /support/:id — one ticket with its replies.
 *
 * A customer may only read their own; an admin may read any. The customer check
 * is a 404 rather than a 403 so the existence of someone else's ticket is not
 * confirmed.
 */
const getTicket = async (req, res, next) => {
  try {
    const ticket = await SupportTicket.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } }
    });

    if (!ticket) return errorResponse(res, 'Ticket not found', 404);

    const isAdmin = req.user && req.user.role === 'ADMIN';
    if (!isAdmin && ticket.userId !== req.user.id) return errorResponse(res, 'Ticket not found', 404);

    return successResponse(res, 'Ticket retrieved', { ticket });
  } catch (error) {
    return next(error);
  }
};

/** POST /support/:id/reply — customer or admin adds a message. */
const replyToTicket = async (req, res, next) => {
  try {
    const body = clean(req.body && req.body.message, MAX_BODY);
    if (body.length < 2) return errorResponse(res, 'Write a reply before sending', 400);

    const ticket = await SupportTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return errorResponse(res, 'Ticket not found', 404);

    const isAdmin = req.user.role === 'ADMIN';
    if (!isAdmin && ticket.userId !== req.user.id) return errorResponse(res, 'Ticket not found', 404);
    if (ticket.status === 'closed') return errorResponse(res, 'This ticket is closed', 409);

    const message = await SupportMessage.create({
      data: {
        ticketId: ticket.id,
        authorRole: isAdmin ? 'admin' : 'customer',
        authorId: req.user.id,
        body
      }
    });

    // A customer reply reopens a resolved ticket; an admin reply moves it to
    // pending (waiting on the customer). Closed stays closed.
    const nextStatus = isAdmin
      ? 'pending'
      : ticket.status === 'open' || ticket.status === 'pending'
        ? ticket.status
        : 'open';

    await SupportTicket.update({ where: { id: ticket.id }, data: { status: nextStatus } });

    return successResponse(res, 'Reply added', { message, status: nextStatus }, 201);
  } catch (error) {
    return next(error);
  }
};

/** GET /support — admin queue. */
const listTickets = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.status) {
      const status = String(req.query.status);
      if (!VALID_STATUS.includes(status)) return errorResponse(res, 'Unknown status', 400);
      where.status = status;
    }

    const tickets = await SupportTicket.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200),
      include: { messages: { orderBy: { createdAt: 'asc' } } }
    });

    return successResponse(res, 'Tickets retrieved', { tickets });
  } catch (error) {
    return next(error);
  }
};

/** PATCH /support/:id — admin changes the status. */
const setTicketStatus = async (req, res, next) => {
  try {
    const status = String((req.body && req.body.status) || '');
    if (!VALID_STATUS.includes(status)) return errorResponse(res, 'Unknown status', 400);

    const ticket = await SupportTicket.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!ticket) return errorResponse(res, 'Ticket not found', 404);

    const updated = await SupportTicket.update({ where: { id: ticket.id }, data: { status } });
    return successResponse(res, 'Ticket updated', { ticket: updated });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createTicket,
  listMyTickets,
  getTicket,
  replyToTicket,
  listTickets,
  setTicketStatus
};
