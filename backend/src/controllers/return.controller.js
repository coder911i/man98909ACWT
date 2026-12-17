const { Order, ReturnRequest } = require('../models');
const { sendReturnStatusEmail } = require('../services/notification.service');
const shiprocketService = require('../services/shiprocket.service');
const { successResponse, errorResponse } = require('../utils/response');
const {
  RETURN_WINDOW_DAYS,
  checkEligibility,
  hasOpenRequest,
  restockOrderItems
} = require('../services/return.service');

// Only these transitions are allowed. Anything else is a rejected request, not a
// silent no-op.
const ALLOWED = {
  requested: ['approved', 'rejected'],
  approved: ['restocked', 'refunded'],
  rejected: [],
  restocked: ['refunded'],
  refunded: []
};

const canTransition = (from, to) => Boolean(ALLOWED[from] && ALLOWED[from].includes(to));

/** POST /returns — a customer asks to return a delivered order. */
const createReturn = async (req, res, next) => {
  try {
    const orderId = req.body && req.body.orderId;
    const reason = String((req.body && req.body.reason) || '').trim();

    if (!orderId) return errorResponse(res, 'orderId is required', 400);
    if (reason.length < 10) return errorResponse(res, 'Please describe the reason (at least 10 characters)', 400);
    if (reason.length > 500) return errorResponse(res, 'Reason must be 500 characters or fewer', 400);

    const order = await Order.findUnique({ where: { id: orderId } });
    if (!order) return errorResponse(res, 'Order not found', 404);

    // A customer may only return their own order.
    if (order.userId !== req.user.id) return errorResponse(res, 'Order not found', 404);

    const eligibility = checkEligibility(order);
    if (!eligibility.eligible) return errorResponse(res, eligibility.reason, 400);

    if (await hasOpenRequest(order.id)) {
      return errorResponse(res, 'A return request is already open for this order', 409);
    }

    const request = await ReturnRequest.create({
      data: { orderId: order.id, userId: req.user.id, reason, status: 'requested' }
    });

    return successResponse(res, 'Return request submitted', { request }, 201);
  } catch (error) {
    return next(error);
  }
};

/** GET /returns/my — the customer's own requests. */
const listMyReturns = async (req, res, next) => {
  try {
    const requests = await ReturnRequest.findMany({
      where: { userId: req.user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
    });
    return successResponse(res, 'Return requests retrieved', { requests });
  } catch (error) {
    return next(error);
  }
};

/** GET /returns — admin queue. */
const listReturns = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.status) where.status = String(req.query.status);

    const requests = await ReturnRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200)
    });

    return successResponse(res, 'Return requests retrieved', { requests });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /returns/:id — admin approves or rejects.
 *
 * Approval restores stock through the audited inventory transaction and flags the
 * order as needing a refund. The refund itself stays manual: the repository has
 * no PayU refund API, and the existing cancellation flow works the same way
 * (`order.refundRequired`). Marking it "refunded" without money moving would be a
 * lie, so that state is only reachable when an admin says so explicitly.
 */
const decideReturn = async (req, res, next) => {
  try {
    const status = String((req.body && req.body.status) || '');
    const note = String((req.body && req.body.note) || '').trim().slice(0, 500);

    const request = await ReturnRequest.findUnique({ where: { id: req.params.id } });
    if (!request) return errorResponse(res, 'Return request not found', 404);

    if (!canTransition(request.status, status)) {
      return errorResponse(res, `Cannot move a return from "${request.status}" to "${status}"`, 409);
    }

    // Claim the request atomically before doing any work. A conditional update
    // means only one caller can move it out of its current state, so two admins
    // clicking Approve at the same moment cannot both restore the same stock.
    const decidedAt = new Date();
    const claim = await ReturnRequest.updateMany({
      where: { id: request.id, status: request.status },
      data: {
        status,
        decidedBy: req.user.id,
        decidedAt,
        decisionNote: note || null
      }
    });

    if (!claim || claim.count === 0) {
      return errorResponse(res, 'This request has already been decided', 409);
    }

    if (status === 'approved') {
      const order = await Order.findUnique({ where: { id: request.orderId } });
      if (!order) return errorResponse(res, 'Order not found', 404);

      const restock = await restockOrderItems(order, req.user, req);
      const updated = await ReturnRequest.update({
        where: { id: request.id },
        data: { status: 'restocked', restockedAt: new Date() }
      });

      // Money still has to go back to the buyer; that is the existing manual path.
      await Order.update({ where: { id: order.id }, data: { refundRequired: true } });

      // PRD H4.5 - schedule the reverse pickup. Fire and forget for the same reason
      // as the email: the decision is already written and stock already restored,
      // so a Shiprocket outage must not turn a successful approval into an error.
      //
      // The outcome is reported back in the response so an admin can see whether the
      // courier was booked or has to be arranged by hand.
      let pickup = { booked: false, reason: 'not attempted' };
      try {
        const shipment = await shiprocketService.createReversePickup(request, order);
        pickup = { booked: true, shipmentId: shipment?.shipment_id || null, awb: shipment?.awb_code || null };

        await ReturnRequest.update({
          where: { id: request.id },
          data: {
            reversePickupId: shipment?.shipment_id ? String(shipment.shipment_id) : null,
            reverseAwb: shipment?.awb_code ? String(shipment.awb_code) : null
          }
        }).catch(() => {});
      } catch (error) {
        // Credential-blocked or a vendor outage: say so plainly, do not fail the
        // approval. The admin can still book the pickup from the Shiprocket panel.
        pickup = { booked: false, reason: error.message || 'reverse pickup could not be booked' };
      }

      // Fire and forget: the decision is already written, and a broken mail server
      // must not turn a successful approval into an error for the admin.
      sendReturnStatusEmail(request.id, 'Approved').catch((error) =>
        console.error('[Return Controller]: approval email failed:', error.message)
      );

      return successResponse(res, 'Return approved, stock restored and refund flagged', {
        request: updated,
        restock,
        reversePickup: pickup
      });
    }

    const updated = await ReturnRequest.findUnique({ where: { id: request.id } });

    const label = status.charAt(0).toUpperCase() + status.slice(1);
    sendReturnStatusEmail(request.id, label).catch((error) =>
      console.error('[Return Controller]: status email failed:', error.message)
    );

    return successResponse(res, 'Return request updated', { request: updated });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createReturn,
  listMyReturns,
  listReturns,
  decideReturn,
  RETURN_WINDOW_DAYS,
  canTransition
};
