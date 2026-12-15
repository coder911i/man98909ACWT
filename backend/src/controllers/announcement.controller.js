const { Announcement } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

// Only same-site paths and http(s) links - never javascript: or data: URLs,
// since this text/link is rendered on every public page.
const isSafeLink = (value) => /^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value);

const parseBool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 'true' || value === 1 || value === '1';
};

const parseDate = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/**
 * Validate a create/update body into prisma data. Returns { data } or { error }.
 * With `partial` only the fields present are validated (PUT/PATCH).
 */
const buildData = (body, partial) => {
  const data = {};

  if (!partial || body.text !== undefined) {
    const text = String(body.text || '').trim();
    if (!text) return { error: 'Announcement text is required' };
    if (text.length > 300) return { error: 'Announcement text must be 300 characters or fewer' };
    data.text = text;
  }

  if (body.linkUrl !== undefined) {
    const link = String(body.linkUrl || '').trim();
    if (link && !isSafeLink(link)) return { error: 'Link must start with / or http(s)://' };
    data.linkUrl = link || null;
  }

  if (body.isActive !== undefined) data.isActive = parseBool(body.isActive, true);

  if (body.sortOrder !== undefined) {
    const n = parseInt(body.sortOrder, 10);
    data.sortOrder = Number.isFinite(n) ? n : 0;
  }

  if (body.startsAt !== undefined) {
    const d = parseDate(body.startsAt);
    if (d === undefined) return { error: 'Invalid start date' };
    data.startsAt = d;
  }
  if (body.endsAt !== undefined) {
    const d = parseDate(body.endsAt);
    if (d === undefined) return { error: 'Invalid end date' };
    data.endsAt = d;
  }

  if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
    return { error: 'End date must be after the start date' };
  }

  return { data };
};

/** Active messages inside their schedule window, for the public site. */
const getActiveAnnouncements = async (req, res, next) => {
  try {
    const now = new Date();
    const items = await Announcement.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }
        ]
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, text: true, linkUrl: true }
    });
    return successResponse(res, 'Announcements retrieved successfully', items);
  } catch (error) {
    return next(error);
  }
};

const adminListAnnouncements = async (req, res, next) => {
  try {
    const items = await Announcement.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return successResponse(res, 'Announcements retrieved successfully', items);
  } catch (error) {
    return next(error);
  }
};

const adminCreateAnnouncement = async (req, res, next) => {
  try {
    const { data, error } = buildData(req.body || {}, false);
    if (error) return errorResponse(res, error, 400);
    const created = await Announcement.create({ data });
    return successResponse(res, 'Announcement created successfully', created, 201);
  } catch (err) {
    return next(err);
  }
};

const adminUpdateAnnouncement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await Announcement.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Announcement not found', 404);

    const { data, error } = buildData(req.body || {}, true);
    if (error) return errorResponse(res, error, 400);

    // Re-check the window against the stored dates when only one side changed.
    const startsAt = data.startsAt !== undefined ? data.startsAt : existing.startsAt;
    const endsAt = data.endsAt !== undefined ? data.endsAt : existing.endsAt;
    if (startsAt && endsAt && endsAt <= startsAt) {
      return errorResponse(res, 'End date must be after the start date', 400);
    }

    const updated = await Announcement.update({ where: { id }, data });
    return successResponse(res, 'Announcement updated successfully', updated);
  } catch (err) {
    return next(err);
  }
};

const adminDeleteAnnouncement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await Announcement.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Announcement not found', 404);
    await Announcement.delete({ where: { id } });
    return successResponse(res, 'Announcement deleted successfully', { deleted: true });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getActiveAnnouncements,
  adminListAnnouncements,
  adminCreateAnnouncement,
  adminUpdateAnnouncement,
  adminDeleteAnnouncement
};
