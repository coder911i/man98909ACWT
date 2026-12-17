const { successResponse } = require('../utils/response');
const { reconcile } = require('../services/paymentReconciliation.service');

/** GET /admin/payments/reconciliation?days=30 (Admin only). */
const getReconciliation = async (req, res, next) => {
  try {
    const report = await reconcile({ days: req.query.days });
    return successResponse(res, 'Reconciliation retrieved successfully', report);
  } catch (error) {
    return next(error);
  }
};

module.exports = { getReconciliation };
