const { MobileNumberRequest } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const transporter = require('../config/mailer');
const config = require('../config/env');
const { parseDob, normalizeMobile, NumerologyInputError } = require('../services/mobileNumerology/engine');

// Primary objectives offered on the "Mobile Number Customization" form.
const OBJECTIVES = [
  'Career and Professional Growth',
  'Business and Entrepreneurship',
  'Financial Stability and Opportunities',
  'Marriage and Relationships',
  'Confidence and Personal Development',
  'Multiple Areas of Life',
  'Other'
];
const STATUSES = ['new', 'contacted', 'payment_received', 'in_progress', 'number_shared', 'delivered', 'cancelled'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const text = (value, max) => String(value ?? '').trim().slice(0, max);

const generateRef = () => `MN-${Math.floor(100000 + Math.random() * 900000)}`;

const row = (label, value) => `<p><strong>${label}:</strong> ${escapeHtml(value) || 'N/A'}</p>`;

const notifyAdmin = async (r) => {
  if (!transporter) return;
  try {
    await transporter.sendMail({
      from: config.SMTP_FROM,
      to: config.ADMIN_EMAIL,
      subject: `[Mobile Number Customization] New request ${r.ref} from ${r.fullName}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;">
          <h2>New Mobile Number Customization request (${escapeHtml(r.ref)})</h2>
          ${row('Full name', r.fullName)}
          ${row('Date of birth', r.dateOfBirth.toISOString().slice(0, 10))}
          ${row('Time of birth', r.timeOfBirth)}
          ${row('Place of birth', r.placeOfBirth)}
          ${row('Current city and state', r.currentCityState)}
          ${row('WhatsApp number', r.whatsapp)}
          ${row('Email', r.email)}
          ${row('Primary objective', r.objective === 'Other' ? `Other - ${r.objectiveOther}` : r.objective)}
        </div>`
    });
  } catch (error) {
    console.error('[MobileNumberRequest Controller]: admin email failed:', error.message);
  }
};

const notifyCustomer = async (r) => {
  if (!transporter) return;
  try {
    await transporter.sendMail({
      from: config.SMTP_FROM,
      to: r.email,
      subject: `Your Mobile Number Customization request ${r.ref} - Vaidik Vidhya`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;">
          <h2>Thank you, ${escapeHtml(r.fullName)}</h2>
          <p>We have received your request for a personalised mobile number.</p>
          <p><strong>Your reference:</strong> ${escapeHtml(r.ref)}</p>
          <p>Please quote this reference in every message to us, including when you share your payment confirmation.
          Our team will contact you on WhatsApp (${escapeHtml(r.whatsapp)}) with the next steps.</p>
          <p style="color:#555;font-size:13px;">Vaidik Vidhya&trade; - an initiative of AstroLogical Solutions&trade;.
          A mobile number cannot guarantee any particular result; our service offers guidance based on traditional
          astrological and numerological interpretations.</p>
        </div>`
    });
  } catch (error) {
    console.error('[MobileNumberRequest Controller]: customer email failed:', error.message);
  }
};

/** Public: the "Mobile Number Customization Form". */
const submitRequest = async (req, res, next) => {
  try {
    const body = req.body || {};

    const fullName = text(body.fullName, 150);
    if (!fullName) return errorResponse(res, 'Full name is required', 400);

    let dob;
    try {
      dob = parseDob(body.dateOfBirth);
    } catch (error) {
      if (error instanceof NumerologyInputError) return errorResponse(res, error.message, 400);
      throw error;
    }
    if (!dob) return errorResponse(res, 'Date of birth is required', 400);

    const timeOfBirth = text(body.timeOfBirth, 50);
    if (!timeOfBirth) return errorResponse(res, 'Time of birth is required', 400);

    const placeOfBirth = text(body.placeOfBirth, 150);
    if (!placeOfBirth) return errorResponse(res, 'Place of birth is required', 400);

    const currentCityState = text(body.currentCityState, 150);
    if (!currentCityState) return errorResponse(res, 'Current city and state is required', 400);

    let whatsapp;
    try {
      whatsapp = normalizeMobile(body.whatsapp, 'WhatsApp number');
    } catch (error) {
      if (error instanceof NumerologyInputError) return errorResponse(res, error.message, 400);
      throw error;
    }

    const email = text(body.email, 150).toLowerCase();
    if (!EMAIL_RE.test(email)) return errorResponse(res, 'A valid email address is required', 400);

    const objective = text(body.objective, 100);
    if (!OBJECTIVES.includes(objective)) return errorResponse(res, 'Please choose your primary objective', 400);
    const objectiveOther = objective === 'Other' ? text(body.objectiveOther, 300) : null;
    if (objective === 'Other' && !objectiveOther) {
      return errorResponse(res, 'Please describe your objective', 400);
    }

    // All three consents must be given before the request is accepted.
    if (body.consentData !== true || body.consentPolicy !== true || body.consentNoGuarantee !== true) {
      return errorResponse(res, 'Please accept all the confirmations to continue', 400);
    }

    const data = {
      fullName,
      dateOfBirth: new Date(`${dob.iso}T00:00:00.000Z`),
      timeOfBirth,
      placeOfBirth,
      currentCityState,
      whatsapp,
      email,
      objective,
      objectiveOther,
      consentAt: new Date()
    };

    // Reference is random, so retry on the (rare) unique-constraint clash.
    let created = null;
    for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
      try {
        created = await MobileNumberRequest.create({ data: { ...data, ref: generateRef() } });
      } catch (error) {
        if (error.code !== 'P2002') throw error;
      }
    }
    if (!created) return errorResponse(res, 'Could not create your request. Please try again.', 500);

    notifyAdmin(created);
    notifyCustomer(created);

    return successResponse(
      res,
      'Your request has been received',
      { ref: created.ref, fullName: created.fullName, whatsapp: created.whatsapp },
      201
    );
  } catch (error) {
    return next(error);
  }
};

/** Admin: list requests, newest first. */
const listRequests = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const where = {};
    if (req.query.status && STATUSES.includes(String(req.query.status))) where.status = String(req.query.status);
    const search = String(req.query.search || '').trim();
    if (search) {
      where.OR = [
        { ref: { contains: search } },
        { fullName: { contains: search } },
        { whatsapp: { contains: search.replace(/\D/g, '') || search } },
        { email: { contains: search } }
      ];
    }
    const [items, total] = await Promise.all([
      MobileNumberRequest.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      MobileNumberRequest.count({ where })
    ]);
    return successResponse(res, 'Requests retrieved successfully', { items, total, page, limit });
  } catch (error) {
    return next(error);
  }
};

/** Admin: move a request along (status) and keep notes. */
const updateRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await MobileNumberRequest.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Request not found', 404);

    const data = {};
    if (req.body.status !== undefined) {
      if (!STATUSES.includes(req.body.status)) return errorResponse(res, `status must be one of ${STATUSES.join(', ')}`, 400);
      data.status = req.body.status;
    }
    if (req.body.adminNote !== undefined) data.adminNote = text(req.body.adminNote, 2000) || null;
    if (!Object.keys(data).length) return errorResponse(res, 'Nothing to update', 400);

    const updated = await MobileNumberRequest.update({ where: { id }, data });
    return successResponse(res, 'Request updated successfully', updated);
  } catch (error) {
    return next(error);
  }
};

module.exports = { OBJECTIVES, STATUSES, submitRequest, listRequests, updateRequest };
