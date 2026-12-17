const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const {
  prisma,
  ConsultationService,
  Consultant,
  ConsultationBooking,
  AuditLog
} = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { csvDocument } = require('../utils/csv');
const { recordAudit } = require('../services/audit.service');
const consultationService = require('../services/consultation.service');
const { genericContent } = require('../data/consultationCatalog');
const config = require('../config/env');

const { ConsultationError, feeFor, isValidTime, toMinutes } = consultationService;

const CATEGORIES = ['astrology', 'numerology', 'vastu'];
// The order of services inside a category, on the website and in the admin panel. The two
// tie-breaks matter: on sortOrder alone, services sharing a number come back in no set order.
const SERVICE_ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }];
const BOOKING_STATUSES = ['pending_payment', 'paid', 'cancelled', 'completed'];

// Maps a ConsultationError to its status code; anything else goes to the
// global error handler.
const handle = (res, next, error) => {
  if (error instanceof ConsultationError) return errorResponse(res, error.message, error.statusCode);
  return next(error);
};

const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

const toNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const parseJsonish = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
};

const parseList = (value) => {
  const parsed = parseJsonish(value, null);
  if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
  return String(value || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
};

const parseBool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 'true' || value === '1' || value === 1;
};

// ---------------------------------------------------------------------------
// Public: services & consultants
// ---------------------------------------------------------------------------

const publicConsultant = (c, fee) => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  photoUrl: c.photoUrl,
  headline: c.headline,
  bio: c.bio,
  experienceYears: c.experienceYears,
  specialisations: c.specialisations,
  languages: c.languages,
  durationMinutes: c.durationMinutes,
  fee
});

const listServices = async (req, res, next) => {
  try {
    const { category } = req.query;
    if (category && !CATEGORIES.includes(category)) return errorResponse(res, 'Invalid category', 400);

    const services = await ConsultationService.findMany({
      where: { isActive: true, ...(category ? { category } : {}) },
      orderBy: [{ category: 'asc' }, ...SERVICE_ORDER],
      include: {
        consultants: { where: { consultant: { isActive: true } }, include: { consultant: true } }
      }
    });

    const data = services.map((s) => {
      const fees = s.consultants.map((l) => feeFor(l.consultant, l));
      return {
        id: s.id,
        category: s.category,
        slug: s.slug,
        title: s.title,
        tagline: s.tagline,
        shortDescription: s.shortDescription,
        imageUrl: s.imageUrl,
        consultantCount: s.consultants.length,
        startingFee: fees.length ? Math.min(...fees) : null
      };
    });

    return successResponse(res, 'Services retrieved successfully', data);
  } catch (error) {
    return next(error);
  }
};

const getService = async (req, res, next) => {
  try {
    const service = await ConsultationService.findFirst({
      where: { slug: req.params.slug, isActive: true },
      include: {
        consultants: {
          where: { consultant: { isActive: true } },
          include: { consultant: true },
          orderBy: { consultant: { sortOrder: 'asc' } }
        }
      }
    });
    if (!service) return errorResponse(res, 'Service not found', 404);

    return successResponse(res, 'Service retrieved successfully', {
      id: service.id,
      category: service.category,
      slug: service.slug,
      title: service.title,
      tagline: service.tagline,
      shortDescription: service.shortDescription,
      imageUrl: service.imageUrl,
      content: service.content,
      consultants: service.consultants.map((l) => publicConsultant(l.consultant, feeFor(l.consultant, l)))
    });
  } catch (error) {
    return next(error);
  }
};

const getConsultantSlots = async (req, res, next) => {
  try {
    const data = await consultationService.getAvailableSlots(req.params.id, req.query.days);
    return successResponse(res, 'Slots retrieved successfully', data);
  } catch (error) {
    return handle(res, next, error);
  }
};

// ---------------------------------------------------------------------------
// Public: bookings
// ---------------------------------------------------------------------------

const createBooking = async (req, res, next) => {
  try {
    const { serviceId, consultantId, slotStart, consent } = req.body || {};
    if (!serviceId || !consultantId || !slotStart) {
      return errorResponse(res, 'serviceId, consultantId and slotStart are required', 400);
    }

    // PRD H8.6 / DPDP: a date, time and place of birth is personal data, and
    // submitting a form is not the same as agreeing to it being processed. The
    // tick is required and the timestamp is stored with the booking.
    if (consent !== true) {
      return errorResponse(
        res,
        'Please agree to us using your birth details for this consultation.',
        400
      );
    }

    const data = await consultationService.createBooking(
      { ...req.body, consentAt: new Date() },
      req.user
    );
    return successResponse(res, 'Booking created. Continue to payment.', data, 201);
  } catch (error) {
    return handle(res, next, error);
  }
};

/**
 * POST /consultations/bookings/:id/feedback
 *
 * PRD H7.8. Feedback is only accepted for a session that actually happened, and
 * only once: an owner who could quietly edit ratings would make the number
 * meaningless.
 */
const submitBookingFeedback = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rating, feedback } = req.body || {};

    // Number, not parseInt: parseInt(2.5) is 2, which would silently accept a
    // rating nobody gave. A star rating is a whole number or it is not a rating.
    const parsed = Number(rating);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
      return errorResponse(res, 'Rating must be a whole number between 1 and 5', 400);
    }

    const booking = await ConsultationBooking.findUnique({ where: { id } });
    if (!booking) return errorResponse(res, 'Booking not found', 404);

    // Only the customer who booked it may rate it.
    if (booking.userId && req.user && booking.userId !== req.user.id) {
      return errorResponse(res, 'You can only leave feedback on your own consultation', 403);
    }

    // A session that has not happened cannot have an opinion about it.
    if (booking.status !== 'completed') {
      return errorResponse(res, 'You can leave feedback once the consultation is completed', 400);
    }

    if (booking.feedbackAt) {
      return errorResponse(res, 'You have already left feedback for this consultation', 409);
    }

    const updated = await ConsultationBooking.update({
      where: { id },
      data: {
        rating: parsed,
        feedback: String(feedback || '').trim().slice(0, 2000) || null,
        feedbackAt: new Date()
      },
      select: { id: true, rating: true, feedback: true, feedbackAt: true }
    });

    return successResponse(res, 'Thank you for the feedback', updated, 201);
  } catch (error) {
    return handle(res, next, error);
  }
};

const getBooking = async (req, res, next) => {
  try {
    const data = await consultationService.getBookingSummary(req.params.id);
    return successResponse(res, 'Booking retrieved successfully', data);
  } catch (error) {
    return handle(res, next, error);
  }
};

// ---------------------------------------------------------------------------
// Admin: consultants
// ---------------------------------------------------------------------------

const parseAvailability = (raw) => {
  const list = parseJsonish(raw, []);
  if (!Array.isArray(list)) throw new ConsultationError('availability must be a list');

  return list.map((row) => {
    const weekday = Number(row.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      throw new ConsultationError('Availability weekday must be 0 (Sunday) to 6 (Saturday)');
    }
    if (!isValidTime(row.startTime) || !isValidTime(row.endTime)) {
      throw new ConsultationError('Availability times must look like 10:00');
    }
    if (toMinutes(row.startTime) >= toMinutes(row.endTime)) {
      throw new ConsultationError('Availability end time must be after start time');
    }
    return { weekday, startTime: row.startTime, endTime: row.endTime };
  });
};

const parseServiceLinks = (raw) => {
  const list = parseJsonish(raw, []);
  if (!Array.isArray(list)) throw new ConsultationError('services must be a list');
  return list.map((row) => {
    const fee = row.fee === '' || row.fee === null || row.fee === undefined ? null : Number(row.fee);
    if (fee !== null && (!Number.isFinite(fee) || fee < 0)) throw new ConsultationError('Invalid service fee');
    return { serviceId: String(row.serviceId), fee };
  });
};

/** Resizes an uploaded image to WebP under uploads/<folder>/ and returns its public path. */
const storeImage = async (file, folder, width, height) => {
  const dir = path.join(config.UPLOADS_DIR, folder);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${uuidv4()}.webp`;
  await sharp(file.buffer).resize({ width, height, fit: 'cover' }).webp({ quality: 85 }).toFile(path.join(dir, filename));
  const cdn = config.CDN_URL ? config.CDN_URL.replace(/\/$/, '') : '';
  return `${cdn}/uploads/${folder}/${filename}`;
};

const savePhoto = (file) => storeImage(file, 'consultants', 600, 600);
const saveServiceImage = (file) => storeImage(file, 'services', 1200, 800);

const adminConsultantInclude = {
  availability: { orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }] },
  services: { include: { service: { select: { id: true, title: true, category: true } } } }
};

const adminListConsultants = async (req, res, next) => {
  try {
    const data = await Consultant.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: adminConsultantInclude
    });
    return successResponse(res, 'Consultants retrieved successfully', data);
  } catch (error) {
    return next(error);
  }
};

const buildConsultantData = (body) => {
  const name = String(body.name || '').trim();
  if (!name) throw new ConsultationError('Consultant name is required');

  const defaultFee = toNumber(body.defaultFee, NaN);
  if (!Number.isFinite(defaultFee) || defaultFee < 0) throw new ConsultationError('A valid consultation fee is required');

  const durationMinutes = toNumber(body.durationMinutes, 15);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 240) {
    throw new ConsultationError('Duration must be between 5 and 240 minutes');
  }

  return {
    name,
    headline: String(body.headline || '').trim().slice(0, 200) || null,
    bio: String(body.bio || '').trim() || null,
    experienceYears: Math.max(0, parseInt(body.experienceYears, 10) || 0),
    specialisations: parseList(body.specialisations),
    languages: parseList(body.languages),
    defaultFee,
    durationMinutes,
    isActive: parseBool(body.isActive, true),
    sortOrder: parseInt(body.sortOrder, 10) || 0
  };
};

const adminCreateConsultant = async (req, res, next) => {
  try {
    const data = buildConsultantData(req.body);
    const availability = parseAvailability(req.body.availability);
    const links = parseServiceLinks(req.body.services);
    const photoUrl = req.file ? await savePhoto(req.file) : null;

    const created = await Consultant.create({
      data: {
        ...data,
        slug: `${slugify(data.name) || 'consultant'}-${uuidv4().slice(0, 6)}`,
        photoUrl,
        availability: { create: availability },
        services: { create: links }
      },
      include: adminConsultantInclude
    });
    return successResponse(res, 'Consultant created successfully', created, 201);
  } catch (error) {
    return handle(res, next, error);
  }
};

const adminUpdateConsultant = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await Consultant.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Consultant not found', 404);

    const data = buildConsultantData(req.body);
    const availability = parseAvailability(req.body.availability);
    const links = parseServiceLinks(req.body.services);
    if (req.file) data.photoUrl = await savePhoto(req.file);
    else if (parseBool(req.body.removePhoto, false)) data.photoUrl = null;

    // Replace the schedule and service links wholesale, atomically.
    const updated = await prisma.$transaction(async (tx) => {
      await tx.consultantAvailability.deleteMany({ where: { consultantId: id } });
      await tx.consultantService.deleteMany({ where: { consultantId: id } });
      return tx.consultant.update({
        where: { id },
        data: {
          ...data,
          availability: { create: availability },
          services: { create: links }
        },
        include: adminConsultantInclude
      });
    });
    return successResponse(res, 'Consultant updated successfully', updated);
  } catch (error) {
    return handle(res, next, error);
  }
};

const adminDeleteConsultant = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await Consultant.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Consultant not found', 404);

    const bookings = await ConsultationBooking.count({ where: { consultantId: id } });
    if (bookings > 0) {
      // Keep booking history intact: hide the consultant instead of deleting.
      await Consultant.update({ where: { id }, data: { isActive: false } });
      return successResponse(res, 'Consultant has bookings, so was deactivated instead of deleted', { deactivated: true });
    }

    await Consultant.delete({ where: { id } });
    return successResponse(res, 'Consultant deleted successfully', { deleted: true });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Admin: services
// ---------------------------------------------------------------------------

const adminListServices = async (req, res, next) => {
  try {
    const data = await ConsultationService.findMany({ orderBy: [{ category: 'asc' }, ...SERVICE_ORDER] });
    return successResponse(res, 'Services retrieved successfully', data);
  } catch (error) {
    return next(error);
  }
};

/** Page content must be a JSON object (arrays and scalars would break the public page). */
const parseContent = (raw) => {
  const parsed = parseJsonish(raw, undefined);
  if (parsed === undefined || typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ConsultationError('content must be a JSON object');
  }
  return parsed;
};

/** A URL slug for a new service that no other service uses (-2, -3 ... on a clash). */
const uniqueServiceSlug = async (title) => {
  const base = slugify(title) || 'service';
  for (let n = 1; n < 100; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await ConsultationService.findUnique({ where: { slug } }))) return slug;
  }
  return `${base}-${uuidv4().slice(0, 6)}`;
};

/**
 * Validates the editable service fields. For an update (`partial`) only the
 * fields that were sent are returned; for a create `category` and `title` are required.
 */
const buildServiceData = (body, existing) => {
  const partial = Boolean(existing);
  const data = {};

  if (body.category !== undefined || !partial) {
    if (!CATEGORIES.includes(body.category)) throw new ConsultationError(`category must be one of ${CATEGORIES.join(', ')}`);
    data.category = body.category;
  }
  if (body.title !== undefined || !partial) {
    const title = String(body.title || '').trim();
    if (!title) throw new ConsultationError('Title is required');
    data.title = title.slice(0, 200);
  }
  if (body.tagline !== undefined) data.tagline = String(body.tagline).trim().slice(0, 300) || null;
  if (body.shortDescription !== undefined) data.shortDescription = String(body.shortDescription).trim().slice(0, 500) || null;
  if (body.isActive !== undefined) data.isActive = parseBool(body.isActive, existing ? existing.isActive : true);
  // The display order is the place wanted in the category (1 = first). Blank means "not given".
  if (body.sortOrder !== undefined && String(body.sortOrder).trim() !== '') {
    const position = Number(body.sortOrder);
    if (!Number.isInteger(position)) throw new ConsultationError('Display order must be a whole number');
    data.sortOrder = Math.max(1, position);
  }
  if (body.content !== undefined) data.content = parseContent(body.content);
  return data;
};

const servicesInOrder = (category) =>
  ConsultationService.findMany({ where: { category }, orderBy: SERVICE_ORDER, select: { id: true, sortOrder: true } });

/** The updates that number `rows` 1, 2, 3... as listed. A null row keeps its number free. */
const renumber = (rows) =>
  rows.flatMap((row, index) =>
    row === null || row.sortOrder === index + 1
      ? []
      : [ConsultationService.update({ where: { id: row.id }, data: { sortOrder: index + 1 } })]
  );

/**
 * Makes room for a service at `position` among the `others` of its category: past the end, or
 * no position at all, means last. Returns the number it gets and the updates for the others.
 */
const placeAmong = (others, position) => {
  const index = Math.min(position ?? others.length + 1, others.length + 1) - 1;
  return {
    sortOrder: index + 1,
    writes: renumber([...others.slice(0, index), null, ...others.slice(index)])
  };
};

const adminCreateService = async (req, res, next) => {
  try {
    const data = buildServiceData(req.body || {}, null);
    if (data.content === undefined) data.content = genericContent(data.title);
    data.slug = await uniqueServiceSlug(data.title);
    if (req.file) data.imageUrl = await saveServiceImage(req.file);

    // Last in its category unless the admin picked a position.
    const place = placeAmong(await servicesInOrder(data.category), data.sortOrder);
    data.sortOrder = place.sortOrder;

    const [created] = await prisma.$transaction([ConsultationService.create({ data }), ...place.writes]);
    return successResponse(res, 'Service created successfully', created, 201);
  } catch (error) {
    return handle(res, next, error);
  }
};

const adminUpdateService = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await ConsultationService.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Service not found', 404);

    const body = req.body || {};
    const data = buildServiceData(body, existing);
    if (req.file) data.imageUrl = await saveServiceImage(req.file);
    else if (parseBool(body.removeImage, false)) data.imageUrl = null;

    // A new position, or a move to another category, changes the numbers of other services too.
    const category = data.category || existing.category;
    const changesCategory = category !== existing.category;
    const otherWrites = [];
    if (data.sortOrder !== undefined || changesCategory) {
      const others = (await servicesInOrder(category)).filter((s) => s.id !== id);
      const place = placeAmong(others, data.sortOrder);
      data.sortOrder = place.sortOrder;
      otherWrites.push(...place.writes);
      if (changesCategory) {
        // Close the gap left behind.
        otherWrites.push(...renumber((await servicesInOrder(existing.category)).filter((s) => s.id !== id)));
      }
    }

    const [updated] = await prisma.$transaction([ConsultationService.update({ where: { id }, data }), ...otherWrites]);
    return successResponse(res, 'Service updated successfully', updated);
  } catch (error) {
    return handle(res, next, error);
  }
};

const adminDeleteService = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await ConsultationService.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Service not found', 404);

    const bookings = await ConsultationBooking.count({ where: { serviceId: id } });
    if (bookings > 0) {
      // Keep booking history intact: hide the service instead of deleting it.
      await ConsultationService.update({ where: { id }, data: { isActive: false } });
      return successResponse(res, 'Service has bookings, so was hidden instead of deleted', { deactivated: true });
    }

    // Consultant links go with it (ON DELETE CASCADE).
    await ConsultationService.delete({ where: { id } });
    return successResponse(res, 'Service deleted successfully', { deleted: true });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Admin: bookings
// ---------------------------------------------------------------------------

/**
 * PRD H9.8 - birth details are the most sensitive thing we store: a date, a time
 * and a place of birth together identify a person far more precisely than a name.
 * Every admin read of them is recorded, so "who looked at whose chart" has an
 * answer.
 *
 * The write is fire-and-forget: an audit failure must not deny an admin the
 * record they legitimately need.
 */
const recordBirthDataAccess = async (req, scope, count = 1) => {
  try {
    await AuditLog.create({
      data: {
        actorId: req.user?.id || null,
        action: 'BIRTH_DATA_READ',
        entity: 'ConsultationBooking',
        entityId: null,
        detail: JSON.stringify({ scope, count })
      }
    });
  } catch {
    // Never block a legitimate read on an audit write.
  }
};

const adminListBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const { status, search } = req.query;

    const where = {};
    if (status) {
      if (!BOOKING_STATUSES.includes(status)) return errorResponse(res, 'Invalid status', 400);
      where.status = status;
    }
    if (search) {
      where.OR = [
        { ref: { contains: search } },
        { customerName: { contains: search } },
        { customerEmail: { contains: search } },
        { customerPhone: { contains: search } }
      ];
    }

    const [total, bookings] = await Promise.all([
      ConsultationBooking.count({ where }),
      ConsultationBooking.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          service: { select: { title: true, category: true } },
          consultant: { select: { name: true } }
        }
      })
    ]);

    // The list carries dateOfBirth/timeOfBirth/placeOfBirth for every row.
    if (bookings.length) await recordBirthDataAccess(req, 'admin-list', bookings.length);

    return successResponse(res, 'Bookings retrieved successfully', {
      bookings,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    return next(error);
  }
};

const adminUpdateBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await ConsultationBooking.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Booking not found', 404);

    const { status, adminNote } = req.body || {};
    const data = {};
    if (adminNote !== undefined) data.adminNote = String(adminNote).slice(0, 2000) || null;
    if (status !== undefined) {
      if (!BOOKING_STATUSES.includes(status)) return errorResponse(res, 'Invalid status', 400);
      data.status = status;
      // Cancelling frees the slot for someone else; completing keeps it.
      if (status === 'cancelled') data.activeSlot = null;
    }

    const updated = await ConsultationBooking.update({ where: { id }, data });
    return successResponse(res, 'Booking updated successfully', updated);
  } catch (error) {
    return next(error);
  }
};


/**
 * GET /consultations/bookings/my (signed-in customer)
 *
 * The customer's own consultation history, split into upcoming and past. The PRD
 * asks for "past and upcoming bookings" in the account area; the only existing
 * endpoint was GET /bookings/:id, which needs the id beforehand — so a customer
 * had no way to find their own bookings at all.
 */
const listMyBookings = async (req, res, next) => {
  try {
    const now = new Date();

    const bookings = await ConsultationBooking.findMany({
      where: { userId: req.user.id },
      orderBy: [{ slotStart: 'desc' }, { id: 'desc' }],
      include: {
        consultant: { select: { id: true, name: true } },
        service: { select: { id: true, title: true } }
      }
    });

    const upcoming = bookings
      .filter((booking) => new Date(booking.slotStart) >= now)
      .sort((a, b) => new Date(a.slotStart) - new Date(b.slotStart));
    const past = bookings.filter((booking) => new Date(booking.slotStart) < now);

    return successResponse(res, 'Bookings retrieved successfully', { upcoming, past });
  } catch (error) {
    return next(error);
  }
};


/**
 * GET /consultations/admin/bookings/export (Admin Only)
 *
 * The consultation bookings as CSV. Same rules as the other reports: shared CSV
 * implementation, row cap, private cache and an audit row.
 */
const exportBookingsCsv = async (req, res, next) => {
  try {
    const MAX_ROWS = 5000;

    const bookings = await ConsultationBooking.findMany({
      orderBy: [{ slotStart: 'desc' }, { id: 'desc' }],
      take: MAX_ROWS,
      include: {
        consultant: { select: { name: true } },
        service: { select: { title: true } }
      }
    });

    const header = [
      'Reference', 'Service', 'Consultant', 'Customer', 'Email',
      'Slot', 'Duration (min)', 'Amount', 'Status', 'Booked'
    ];

    const rows = bookings.map((booking) => [
      booking.ref,
      booking.service ? booking.service.title : '',
      booking.consultant ? booking.consultant.name : '',
      booking.customerName,
      booking.customerEmail,
      booking.slotStart ? new Date(booking.slotStart).toISOString() : '',
      booking.durationMinutes,
      booking.amount,
      booking.status,
      booking.createdAt ? new Date(booking.createdAt).toISOString() : ''
    ]);

    const csv = csvDocument(header, rows);

    await recordAudit({
      actor: req.user,
      action: 'consultations.export',
      entityType: 'consultation',
      metadata: { rowCount: bookings.length, truncated: bookings.length === MAX_ROWS },
      req
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="consultations.csv"');
    // Customer names and emails: never let a shared cache keep a copy.
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(csv);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  submitBookingFeedback,
  listServices,
  getService,
  getConsultantSlots,
  createBooking,
  getBooking,
  listMyBookings,
  exportBookingsCsv,
  adminListConsultants,
  adminCreateConsultant,
  adminUpdateConsultant,
  adminDeleteConsultant,
  adminListServices,
  adminCreateService,
  adminUpdateService,
  adminDeleteService,
  adminListBookings,
  adminUpdateBooking
};
