const { AuditLog } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * GET /audit (Admin Only)
 *
 * Read-only view of the audit trail. There is deliberately no create, update or
 * delete endpoint: rows are written by the application as a side effect of the
 * action they describe, and nothing may rewrite history afterwards.
 *
 * Filters: action, entityType, entityId, actorId, from, to. Newest first.
 */
const listAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

    const where = {};
    if (req.query.action) where.action = String(req.query.action);
    if (req.query.entityType) where.entityType = String(req.query.entityType);
    if (req.query.entityId) where.entityId = String(req.query.entityId);
    if (req.query.actorId) where.actorId = String(req.query.actorId);

    const from = req.query.from ? new Date(req.query.from) : null;
    const to = req.query.to ? new Date(req.query.to) : null;
    if (from && Number.isNaN(from.getTime())) return errorResponse(res, 'from must be a valid date', 400);
    if (to && Number.isNaN(to.getTime())) return errorResponse(res, 'to must be a valid date', 400);
    if (from && to && from > to) return errorResponse(res, 'from must be before to', 400);

    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = from;
      if (to) {
        const end = new Date(to);
        // UTC, matching how the date is parsed — a local setHours() would shift
        // the window by the server's offset.
        end.setUTCHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [items, total] = await Promise.all([
      AuditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit
      }),
      AuditLog.count({ where })
    ]);

    return successResponse(res, 'Audit log retrieved successfully', { items, total, page, limit });
  } catch (error) {
    return next(error);
  }
};

module.exports = { listAuditLogs };
