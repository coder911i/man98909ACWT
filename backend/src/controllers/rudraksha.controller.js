const { RudrakshaReport } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { NumerologyInputError } = require('../services/mobileNumerology/engine');
const { calculate: runCalculation, listConcerns } = require('../services/rudraksha/engine');

const handleError = (error, res, next) => {
  if (error instanceof NumerologyInputError) return errorResponse(res, error.message, 400);
  return next(error);
};

// ------------------------------------------------------------------ customer
const options = (req, res) => successResponse(res, 'Rudraksha options retrieved successfully', { concerns: listConcerns() });

const calculate = async (req, res, next) => {
  try {
    const result = runCalculation(req.body || {});
    const { input, profile, rashi, topPicks } = result;

    // The report row is a lead log; losing it must never lose the customer's result.
    let reportId = null;
    try {
      const saved = await RudrakshaReport.create({
        data: {
          userId: req.user.id,
          name: input.name,
          dob: input.dob,
          timeOfBirth: input.timeOfBirth,
          placeOfBirth: input.placeOfBirth,
          concern: input.concern,
          mulank: profile.mulank,
          bhagyank: profile.bhagyank,
          rashi: rashi.sign ? rashi.sign.key : null,
          picks: topPicks.map((p) => p.mukhi).join(','),
          result
        }
      });
      reportId = saved.id;
    } catch (saveError) {
      console.error('[Rudraksha Controller]: report save failed:', saveError.message);
    }

    return successResponse(res, 'Rudraksha suggestions calculated successfully', { reportId, ...result });
  } catch (error) {
    return handleError(error, res, next);
  }
};

const myReports = async (req, res, next) => {
  try {
    const items = await RudrakshaReport.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, name: true, dob: true, concern: true, mulank: true, bhagyank: true, rashi: true, picks: true, createdAt: true }
    });
    return successResponse(res, 'Reports retrieved successfully', items);
  } catch (error) {
    return next(error);
  }
};

const getMyReport = async (req, res, next) => {
  try {
    const report = await RudrakshaReport.findFirst({ where: { id: req.params.id, userId: req.user.id } });
    if (!report) return errorResponse(res, 'Report not found', 404);
    return successResponse(res, 'Report retrieved successfully', report);
  } catch (error) {
    return next(error);
  }
};

// --------------------------------------------------------------------- admin
const adminListReports = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const q = String(req.query.q || '').trim();
    const where = q ? { name: { contains: q } } : {};
    const [items, total] = await Promise.all([
      RudrakshaReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          dob: true,
          timeOfBirth: true,
          placeOfBirth: true,
          concern: true,
          mulank: true,
          bhagyank: true,
          rashi: true,
          picks: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, phone: true } }
        }
      }),
      RudrakshaReport.count({ where })
    ]);
    return successResponse(res, 'Reports retrieved successfully', { items, total, page, limit });
  } catch (error) {
    return next(error);
  }
};

module.exports = { options, calculate, myReports, getMyReport, adminListReports };
