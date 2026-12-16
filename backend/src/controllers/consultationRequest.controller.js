const crypto = require('crypto');
const { ConsultationRequest, AuditLog } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Custom consultation requests (PRD H7.9).
 *
 * Sometimes a customer needs something the four services do not cover: a specific
 * muhurat, a combined reading, a question that does not fit. Forcing that into the
 * booking table would mean inventing a service for it, so it gets its own record
 * and an admin decides whether and how to take it on.
 */

const MAX_TOPIC = 200;
const MAX_DETAILS = 3000;

const newRef = () => `CREQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

/** POST /consultations/requests (public) */
const submitRequest = async (req, res, next) => {
  try {
    const { fullName, email, phone, topic, details, preferredDate, budget } = req.body || {};

    const name = String(fullName || '').trim().slice(0, 150);
    const phoneDigits = String(phone || '').replace(/\D/g, '');
    const topicText = String(topic || '').trim().slice(0, MAX_TOPIC);

    if (!name) return errorResponse(res, 'Please tell us your name', 400);
    if (!/^[6-9]\d{9}$/.test(phoneDigits.slice(-10))) {
      return errorResponse(res, 'Please give a 10-digit Indian mobile number', 400);
    }
    if (!topicText) return errorResponse(res, 'Please tell us what you would like a consultation about', 400);

    const request = await ConsultationRequest.create({
      data: {
        ref: newRef(),
        fullName: name,
        email: email ? String(email).trim().slice(0, 150) : null,
        phone: phoneDigits.slice(-10),
        topic: topicText,
        details: details ? String(details).trim().slice(0, MAX_DETAILS) : null,
        preferredDate: preferredDate ? String(preferredDate).trim().slice(0, 50) : null,
        budget: budget ? String(budget).trim().slice(0, 100) : null,
        // Set explicitly rather than relying on the column default: the response
        // tells the customer their reference and that it is pending, so both have
        // to be true of the row we actually wrote.
        status: 'pending'
      }
    });

    return successResponse(res, 'Thank you — we will get back to you with a quote.', {
      ref: request.ref,
      status: request.status
    }, 201);
  } catch (error) {
    return next(error);
  }
};

/** GET /consultations/requests/admin (admin or support) */
const listRequests = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const where = {};
    if (req.query.status) where.status = String(req.query.status);

    const [total, requests] = await Promise.all([
      ConsultationRequest.count({ where }),
      ConsultationRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      })
    ]);

    return successResponse(res, 'Requests retrieved successfully', {
      requests,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /consultations/requests/admin/:id (admin)
 *
 * Accept with a price, or decline with a note. Declining is a normal outcome, so
 * the record stays: the shop learns what it is being asked for and turning down.
 */
const respondToRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, quotedAmount, adminNote } = req.body || {};

    if (!['accepted', 'declined'].includes(status)) {
      return errorResponse(res, 'Status must be "accepted" or "declined"', 400);
    }

    const existing = await ConsultationRequest.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Request not found', 404);
    if (existing.status !== 'pending') {
      return errorResponse(res, 'This request has already been answered', 409);
    }

    let amount = null;
    if (status === 'accepted') {
      amount = Number(quotedAmount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return errorResponse(res, 'Please give a quote amount to accept this request', 400);
      }
    }

    const updated = await ConsultationRequest.update({
      where: { id },
      data: {
        status,
        quotedAmount: amount,
        adminNote: adminNote ? String(adminNote).trim().slice(0, 2000) : null,
        respondedAt: new Date(),
        respondedBy: req.user?.id || null
      }
    });

    await AuditLog.create({
      data: {
        actorId: req.user?.id || null,
        action: 'CONSULTATION_REQUEST_RESPONDED',
        entity: 'ConsultationRequest',
        entityId: id,
        detail: JSON.stringify({ status, quotedAmount: amount })
      }
    }).catch(() => {});

    return successResponse(res, 'Request updated', updated);
  } catch (error) {
    return next(error);
  }
};

module.exports = { submitRequest, listRequests, respondToRequest };
