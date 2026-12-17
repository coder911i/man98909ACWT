const { successResponse } = require('../utils/response');
const { kpiReport } = require('../services/kpi.service');

/** GET /admin/kpi?days=30 (Admin only) — the numbers an owner checks daily. */
const getKpi = async (req, res, next) => {
  try {
    const report = await kpiReport({ days: req.query.days });
    return successResponse(res, 'KPIs retrieved successfully', report);
  } catch (error) {
    return next(error);
  }
};

module.exports = { getKpi };
