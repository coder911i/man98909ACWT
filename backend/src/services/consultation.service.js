const crypto = require('crypto');
const {
  ConsultationService,
  Consultant,
  ConsultantService,
  ConsultationBooking
} = require('../models');
const payuService = require('./payu.service');
const transporter = require('../config/mailer');
const config = require('../config/env');

// All working hours are entered, and shown to customers, in Indian Standard
// Time. Slots are stored as real UTC instants.
const IST_OFFSET_MIN = 330;
const MIN_LEAD_MINUTES = 60; // can't book a slot that starts within the hour
const HOLD_MINUTES = 15; // an unpaid booking holds its slot this long
const MAX_DAYS_AHEAD = 30;

class ConsultationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

// ---------------------------------------------------------------------------
// Time helpers
// ---------------------------------------------------------------------------

const pad = (n) => String(n).padStart(2, '0');

const toIstDateString = (date) =>
  new Date(date.getTime() + IST_OFFSET_MIN * 60000).toISOString().slice(0, 10);

const istToUtc = (dateStr, hhmm) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, min) - IST_OFFSET_MIN * 60000);
};

const weekdayOf = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const isValidTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));

// ---------------------------------------------------------------------------
// Slot availability
// ---------------------------------------------------------------------------

/**
 * Unpaid bookings older than HOLD_MINUTES release their slot. Run lazily
 * before anything reads or writes slots, so no cron job is needed.
 */
const releaseExpiredHolds = async () => {
  const cutoff = new Date(Date.now() - HOLD_MINUTES * 60000);
  await ConsultationBooking.updateMany({
    where: { status: 'pending_payment', createdAt: { lt: cutoff } },
    data: { status: 'cancelled', activeSlot: null }
  });
};

const slotsForDate = (consultant, dateStr, busy, now) => {
  const weekday = weekdayOf(dateStr);
  const duration = consultant.durationMinutes;
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60000;
  const slots = [];

  for (const window of consultant.availability.filter((a) => a.weekday === weekday)) {
    const end = toMinutes(window.endTime);
    for (let t = toMinutes(window.startTime); t + duration <= end; t += duration) {
      const hhmm = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
      const start = istToUtc(dateStr, hhmm);
      if (start.getTime() < earliest) continue;
      const iso = start.toISOString();
      slots.push({ start: iso, time: hhmm, available: !busy.has(iso) });
    }
  }

  slots.sort((a, b) => a.start.localeCompare(b.start));
  return slots;
};

const loadConsultantForSlots = (consultantId) =>
  Consultant.findFirst({
    where: { id: consultantId, isActive: true },
    include: { availability: true }
  });

const busySlotSet = async (consultantId, from, to) => {
  const rows = await ConsultationBooking.findMany({
    where: {
      consultantId,
      slotStart: { gte: from, lt: to },
      status: { in: ['pending_payment', 'paid', 'completed'] }
    },
    select: { slotStart: true }
  });
  return new Set(rows.map((r) => r.slotStart.toISOString()));
};

/** Slots for the next `days` days, grouped by IST date. Empty days are omitted. */
const getAvailableSlots = async (consultantId, days = 14) => {
  const consultant = await loadConsultantForSlots(consultantId);
  if (!consultant) throw new ConsultationError('Consultant not found', 404);

  await releaseExpiredHolds();

  const span = Math.min(Math.max(parseInt(days, 10) || 14, 1), MAX_DAYS_AHEAD);
  const now = new Date();
  const today = toIstDateString(now);
  const firstDay = istToUtc(today, '00:00');
  const lastDay = new Date(firstDay.getTime() + (span + 1) * 86400000);
  const busy = await busySlotSet(consultantId, firstDay, lastDay);

  const result = [];
  for (let i = 0; i < span; i += 1) {
    const dateStr = toIstDateString(new Date(firstDay.getTime() + i * 86400000 + 12 * 3600000));
    const slots = slotsForDate(consultant, dateStr, busy, now);
    if (slots.length) result.push({ date: dateStr, slots });
  }

  return { durationMinutes: consultant.durationMinutes, days: result };
};

// ---------------------------------------------------------------------------
// Fees
// ---------------------------------------------------------------------------

/**
 * What a booking of this consultant-and-service pairing costs, and what state it
 * starts in (PRD H7.5).
 *
 * A free session is not waiting for money it will never take, so it is confirmed
 * straight away instead of sitting in pending_payment and being swept up by the
 * 15-minute hold release.
 *
 * Pure, so the rule can be tested without standing up the slot machinery.
 */
const pricingFor = (consultant, link) => {
  const requiresPayment = !link || link.requiresPayment !== false;
  return {
    requiresPayment,
    amount: requiresPayment ? feeFor(consultant, link) : 0,
    status: requiresPayment ? 'pending_payment' : 'confirmed'
  };
};

const feeFor = (consultant, link) =>
  Number(link && link.fee != null ? link.fee : consultant.defaultFee);

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

const BIRTH_DETAILS_REQUIRED = new Set(['astrology']);

const clean = (value, max) => String(value == null ? '' : value).trim().slice(0, max);

const validateBookingInput = (input, service) => {
  const customerName = clean(input.name, 150);
  const customerEmail = clean(input.email, 150).toLowerCase();
  const customerPhone = clean(input.phone, 20);

  if (!customerName) throw new ConsultationError('Your name is required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) throw new ConsultationError('A valid email is required');
  if (!/^\+?[0-9\s-]{10,16}$/.test(customerPhone)) throw new ConsultationError('A valid phone number is required');

  const dateOfBirth = clean(input.dateOfBirth, 20);
  const timeOfBirth = clean(input.timeOfBirth, 20);
  const placeOfBirth = clean(input.placeOfBirth, 200);

  if (BIRTH_DETAILS_REQUIRED.has(service.category) && (!dateOfBirth || !timeOfBirth || !placeOfBirth)) {
    throw new ConsultationError('Date, time and place of birth are required for this consultation');
  }

  const concerns = Array.isArray(input.concerns)
    ? input.concerns.map((c) => clean(c, 60)).filter(Boolean).slice(0, 12)
    : [];

  return {
    customerName,
    customerEmail,
    customerPhone,
    dateOfBirth: dateOfBirth || null,
    timeOfBirth: timeOfBirth || null,
    placeOfBirth: placeOfBirth || null,
    concerns,
    concernNote: clean(input.concernNote, 2000) || null
  };
};

const newRef = () => `CON-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

/**
 * Create a pending booking that holds the chosen slot, and return the PayU
 * hosted-checkout fields the frontend posts to start the payment.
 */
const createBooking = async (input, user) => {
  const service = await ConsultationService.findFirst({ where: { id: input.serviceId, isActive: true } });
  if (!service) throw new ConsultationError('Service not found', 404);

  const consultant = await loadConsultantForSlots(input.consultantId);
  if (!consultant) throw new ConsultationError('Consultant not found', 404);

  const link = await ConsultantService.findUnique({
    where: { consultantId_serviceId: { consultantId: consultant.id, serviceId: service.id } }
  });
  if (!link) throw new ConsultationError('This consultant does not offer the selected service');

  const details = validateBookingInput(input, service);

  const slotDate = new Date(input.slotStart);
  if (Number.isNaN(slotDate.getTime())) throw new ConsultationError('Please choose a valid slot');
  const slotIso = slotDate.toISOString();

  await releaseExpiredHolds();

  // The slot must be one of the consultant's real, still-free slots.
  const dateStr = toIstDateString(slotDate);
  const dayStart = istToUtc(dateStr, '00:00');
  const busy = await busySlotSet(consultant.id, dayStart, new Date(dayStart.getTime() + 86400000));
  const match = slotsForDate(consultant, dateStr, busy, new Date()).find((s) => s.start === slotIso);
  if (!match) throw new ConsultationError('That slot is not available. Please choose another one.', 409);
  if (!match.available) throw new ConsultationError('That slot has just been booked. Please choose another one.', 409);

  // PRD H7.5: the payment switch is per consultant-and-service pairing.
  const pricing = pricingFor(consultant, link);
  const amount = pricing.amount;
  const txnid = `CON${crypto.randomBytes(8).toString('hex')}`;

  let booking;
  try {
    booking = await ConsultationBooking.create({
      data: {
        ref: newRef(),
        serviceId: service.id,
        consultantId: consultant.id,
        userId: user ? user.id : null,
        ...details,
        // PRD H8.6 - recorded consent, not implied consent.
        consentAt: input.consentAt instanceof Date ? input.consentAt : new Date(),
        slotStart: slotDate,
        slotEnd: new Date(slotDate.getTime() + consultant.durationMinutes * 60000),
        durationMinutes: consultant.durationMinutes,
        amount,
        // PRD H7.5: a free session is not waiting for money it will never take, so
        // it is confirmed straight away instead of sitting in pending_payment and
        // being swept up by the 15-minute hold release.
        status: pricing.status,
        activeSlot: `${consultant.id}|${slotIso}`,
        payuTxnId: txnid
      }
    });
  } catch (error) {
    // The UNIQUE activeSlot column caught a concurrent booking of the same slot.
    if (error.code === 'P2002') {
      throw new ConsultationError('That slot has just been booked. Please choose another one.', 409);
    }
    throw error;
  }

  // PayU's hash covers productinfo/firstname verbatim, so keep them plain.
  const payuPayment = payuService.createPaymentRequest({
    txnid,
    amount,
    productinfo: `Consultation ${booking.ref}`,
    firstname: details.customerName.replace(/[^a-zA-Z ]/g, '').trim().slice(0, 40) || 'Customer',
    email: details.customerEmail,
    phone: details.customerPhone.replace(/[^0-9]/g, '').slice(-10)
  });

  return { booking: summarise(booking, service, consultant), payuPayment };
};

const summarise = (booking, service, consultant) => ({
  id: booking.id,
  ref: booking.ref,
  status: booking.status,
  amount: Number(booking.amount),
  slotStart: booking.slotStart,
  slotEnd: booking.slotEnd,
  durationMinutes: booking.durationMinutes,
  serviceTitle: service ? service.title : undefined,
  consultantName: consultant ? consultant.name : undefined
});

const getBookingSummary = async (id) => {
  const booking = await ConsultationBooking.findUnique({
    where: { id },
    include: { service: true, consultant: true }
  });
  if (!booking) throw new ConsultationError('Booking not found', 404);
  return summarise(booking, booking.service, booking.consultant);
};

// ---------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------

const esc = (v) =>
  String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const formatSlot = (date) =>
  new Date(date).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short'
  });

const sendPaidEmails = async (booking) => {
  if (!transporter) return;
  const rows = `
    <p><strong>Reference:</strong> ${esc(booking.ref)}</p>
    <p><strong>Consultation:</strong> ${esc(booking.service.title)}</p>
    <p><strong>Consultant:</strong> ${esc(booking.consultant.name)}</p>
    <p><strong>When:</strong> ${esc(formatSlot(booking.slotStart))} (IST), ${booking.durationMinutes} minutes</p>
    <p><strong>Amount paid:</strong> &#8377;${Number(booking.amount).toFixed(2)}</p>`;

  try {
    await transporter.sendMail({
      from: config.SMTP_FROM,
      to: booking.customerEmail,
      subject: `Consultation confirmed - ${booking.ref}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;">
        <h2>Your consultation is confirmed</h2>
        <p>Hello ${esc(booking.customerName)}, thank you for booking with Astro Logical Solutions.</p>
        ${rows}
        <p>Our team will contact you on ${esc(booking.customerPhone)} with the consultation details.</p>
      </div>`
    });
    await transporter.sendMail({
      from: config.SMTP_FROM,
      to: config.ADMIN_EMAIL,
      subject: `[Consultation] New paid booking ${booking.ref}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;">
        <h2>New paid consultation booking</h2>
        ${rows}
        <p><strong>Customer:</strong> ${esc(booking.customerName)}, ${esc(booking.customerPhone)}, ${esc(booking.customerEmail)}</p>
        <p><strong>Birth details:</strong> ${esc(booking.dateOfBirth || '-')} / ${esc(booking.timeOfBirth || '-')} / ${esc(booking.placeOfBirth || '-')}</p>
        <p><strong>Concerns:</strong> ${esc((booking.concerns || []).join(', ') || '-')}</p>
        <p><strong>Note:</strong> ${esc(booking.concernNote || '-')}</p>
      </div>`
    });
  } catch (error) {
    console.error('[Consultation] Email notification failed:', error.message);
  }
};

// ---------------------------------------------------------------------------
// PayU postback
// ---------------------------------------------------------------------------

const isConsultationTxn = (txnid) => String(txnid || '').startsWith('CON');

/**
 * Same trust model as order.service.verifyAndCompleteOrder: the hash is the
 * only thing that proves the postback came from PayU.
 */
const verifyAndCompleteBooking = async (payuResponse) => {
  const { txnid, status, amount, productinfo, firstname, email, hash, mihpayid, additionalCharges } = payuResponse;

  const booking = await ConsultationBooking.findUnique({
    where: { payuTxnId: txnid },
    include: { service: true, consultant: true }
  });
  if (!booking) throw new Error('Consultation booking not found for this PayU transaction');

  // PayU can post more than once - report the settled state.
  if (booking.status === 'paid' || booking.status === 'completed') return booking;

  const isValid = payuService.verifyResponseHash({ status, txnid, amount, productinfo, firstname, email, hash, additionalCharges });
  if (!isValid) {
    await ConsultationBooking.update({ where: { id: booking.id }, data: { status: 'cancelled', activeSlot: null } });
    throw new Error('Payment verification failed. Invalid hash.');
  }

  if (status !== 'success') {
    return ConsultationBooking.update({
      where: { id: booking.id },
      data: { status: 'cancelled', activeSlot: null },
      include: { service: true, consultant: true }
    });
  }

  // A verified successful payment always wins, even if the 15-minute hold
  // already lapsed. Try to take the slot back; if someone else grabbed it in
  // the meantime, keep the booking as paid but flag it for the admin.
  const data = { status: 'paid', paidAt: new Date(), payuPaymentId: mihpayid ? String(mihpayid) : null };
  let paid;
  try {
    paid = await ConsultationBooking.update({
      where: { id: booking.id },
      data: { ...data, activeSlot: `${booking.consultantId}|${booking.slotStart.toISOString()}` },
      include: { service: true, consultant: true }
    });
  } catch (error) {
    if (error.code !== 'P2002') throw error;
    paid = await ConsultationBooking.update({
      where: { id: booking.id },
      data: {
        ...data,
        activeSlot: null,
        adminNote: 'SLOT CONFLICT: paid after the hold expired and the slot was taken. Contact the customer to reschedule or refund.'
      },
      include: { service: true, consultant: true }
    });
  }

  sendPaidEmails(paid).catch((e) => console.error('[Consultation] email error:', e.message));
  return paid;
};

module.exports = {
  ConsultationError,
  HOLD_MINUTES,
  MAX_DAYS_AHEAD,
  isValidTime,
  toMinutes,
  getAvailableSlots,
  createBooking,
  getBookingSummary,
  feeFor,
  pricingFor,
  isConsultationTxn,
  verifyAndCompleteBooking,
  // exported for unit tests
  _internals: { slotsForDate, istToUtc, toIstDateString, weekdayOf }
};
