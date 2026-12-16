const { ContentPoint } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

// Only sections the frontend actually renders. An unknown section would silently
// create rows nothing can ever display.
const SECTIONS = ['why-choose-us', 'shipping-promise'];

const clean = (value, max) => (value == null ? null : String(value).trim().slice(0, max) || null);

/**
 * Editable homepage copy (PRD "Banner and Content — Why Choose Us", P1).
 */
const listPublicPoints = async (req, res, next) => {
  try {
    const { section } = req.params;
    if (!SECTIONS.includes(section)) return errorResponse(res, 'Unknown content section', 404);

    const points = await ContentPoint.findMany({
      where: { section, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }]
    });

    return successResponse(res, 'Content retrieved successfully', { points });
  } catch (error) {
    return next(error);
  }
};

const adminListPoints = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.section) {
      if (!SECTIONS.includes(req.query.section)) return errorResponse(res, 'Unknown content section', 400);
      where.section = req.query.section;
    }

    const points = await ContentPoint.findMany({
      where,
      orderBy: [{ section: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }]
    });

    return successResponse(res, 'Content retrieved successfully', { points });
  } catch (error) {
    return next(error);
  }
};

const createPoint = async (req, res, next) => {
  try {
    const { section, title, detail, sortOrder, isActive } = req.body;

    if (!SECTIONS.includes(section)) return errorResponse(res, 'Unknown content section', 400);

    const cleanTitle = clean(title, 120);
    if (!cleanTitle) return errorResponse(res, 'A content point needs a title', 400);

    const point = await ContentPoint.create({
      data: {
        section,
        title: cleanTitle,
        detail: clean(detail, 300),
        sortOrder: Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0,
        isActive: isActive === undefined ? true : isActive === true || isActive === 'true'
      }
    });

    return successResponse(res, 'Content point created', { point }, 201);
  } catch (error) {
    return next(error);
  }
};

const updatePoint = async (req, res, next) => {
  try {
    const existing = await ContentPoint.findUnique({ where: { id: req.params.id } });
    if (!existing) return errorResponse(res, 'Content point not found', 404);

    const { title, detail, sortOrder, isActive } = req.body;
    const data = {};

    if (title !== undefined) {
      const value = clean(title, 120);
      if (!value) return errorResponse(res, 'A content point needs a title', 400);
      data.title = value;
    }
    if (detail !== undefined) data.detail = clean(detail, 300);
    if (sortOrder !== undefined) data.sortOrder = Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0;
    if (isActive !== undefined) data.isActive = isActive === true || isActive === 'true';

    const point = await ContentPoint.update({ where: { id: existing.id }, data });
    return successResponse(res, 'Content point updated', { point });
  } catch (error) {
    return next(error);
  }
};

const deletePoint = async (req, res, next) => {
  try {
    const existing = await ContentPoint.findUnique({ where: { id: req.params.id } });
    if (!existing) return errorResponse(res, 'Content point not found', 404);

    await ContentPoint.delete({ where: { id: existing.id } });
    return successResponse(res, 'Content point deleted', {});
  } catch (error) {
    return next(error);
  }
};

module.exports = { listPublicPoints, adminListPoints, createPoint, updatePoint, deletePoint, SECTIONS };
