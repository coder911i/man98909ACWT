const { Banner } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

const MAX_TITLE = 150;
const MAX_SUBTITLE = 300;

const clean = (value, max) => (value == null ? null : String(value).trim().slice(0, max) || null);

/**
 * Homepage banners (PRD "Banner and Content — Hero banners", P1).
 *
 * The hero copy was hard-coded in the frontend, so changing it needed a deploy.
 */
const listPublicBanners = async (req, res, next) => {
  try {
    const now = new Date();

    const banners = await Banner.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
        ]
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }]
    });

    return successResponse(res, 'Banners retrieved successfully', { banners });
  } catch (error) {
    return next(error);
  }
};

const adminListBanners = async (req, res, next) => {
  try {
    const banners = await Banner.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }]
    });
    return successResponse(res, 'Banners retrieved successfully', { banners });
  } catch (error) {
    return next(error);
  }
};

const createBanner = async (req, res, next) => {
  try {
    const { title, subtitle, ctaLabel, ctaHref, imageUrl, isActive, sortOrder, startsAt, endsAt } = req.body;
    const cleanTitle = clean(title, MAX_TITLE);

    if (!cleanTitle) return errorResponse(res, 'A banner needs a title', 400);

    const banner = await Banner.create({
      data: {
        title: cleanTitle,
        subtitle: clean(subtitle, MAX_SUBTITLE),
        ctaLabel: clean(ctaLabel, 60),
        ctaHref: clean(ctaHref, 300),
        imageUrl: clean(imageUrl, 300),
        isActive: isActive === undefined ? true : isActive === true || isActive === 'true',
        sortOrder: Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0,
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null
      }
    });

    return successResponse(res, 'Banner created', { banner }, 201);
  } catch (error) {
    return next(error);
  }
};

const updateBanner = async (req, res, next) => {
  try {
    const existing = await Banner.findUnique({ where: { id: req.params.id } });
    if (!existing) return errorResponse(res, 'Banner not found', 404);

    const data = {};
    const { title, subtitle, ctaLabel, ctaHref, imageUrl, isActive, sortOrder, startsAt, endsAt } = req.body;

    if (title !== undefined) {
      const cleanTitle = clean(title, MAX_TITLE);
      if (!cleanTitle) return errorResponse(res, 'A banner needs a title', 400);
      data.title = cleanTitle;
    }
    if (subtitle !== undefined) data.subtitle = clean(subtitle, MAX_SUBTITLE);
    if (ctaLabel !== undefined) data.ctaLabel = clean(ctaLabel, 60);
    if (ctaHref !== undefined) data.ctaHref = clean(ctaHref, 300);
    if (imageUrl !== undefined) data.imageUrl = clean(imageUrl, 300);
    if (isActive !== undefined) data.isActive = isActive === true || isActive === 'true';
    if (sortOrder !== undefined) data.sortOrder = Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0;
    if (startsAt !== undefined) data.startsAt = startsAt ? new Date(startsAt) : null;
    if (endsAt !== undefined) data.endsAt = endsAt ? new Date(endsAt) : null;

    const banner = await Banner.update({ where: { id: existing.id }, data });
    return successResponse(res, 'Banner updated', { banner });
  } catch (error) {
    return next(error);
  }
};

const deleteBanner = async (req, res, next) => {
  try {
    const existing = await Banner.findUnique({ where: { id: req.params.id } });
    if (!existing) return errorResponse(res, 'Banner not found', 404);

    await Banner.delete({ where: { id: existing.id } });
    return successResponse(res, 'Banner deleted', {});
  } catch (error) {
    return next(error);
  }
};

module.exports = { listPublicBanners, adminListBanners, createBanner, updateBanner, deleteBanner };
