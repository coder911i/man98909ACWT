const { successResponse, errorResponse } = require('../utils/response');
const { backup, restore } = require('../services/backup.service');

/** POST /admin/backup (Admin only) — a JSON snapshot, secrets stripped. */
const createBackup = async (req, res, next) => {
  try {
    const snapshot = await backup({ actorId: req.user?.id || null });
    return successResponse(res, 'Backup created', snapshot);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /admin/backup/restore (Admin only)
 *
 * Dry run unless `commit` is true. Restore is the most dangerous button in the
 * admin panel, so it reports before it writes.
 */
const restoreBackup = async (req, res, next) => {
  try {
    const snapshot = req.body?.snapshot || req.body;
    const commit = req.body?.commit === true || req.body?.commit === 'true';

    const result = await restore({ snapshot, commit, actorId: req.user?.id || null });

    if (!result.ok) return errorResponse(res, result.error, 400);

    return successResponse(
      res,
      commit ? 'Restore applied' : 'Dry run complete - nothing was written',
      { committed: result.committed, summary: result.summary, report: result.report }
    );
  } catch (error) {
    return next(error);
  }
};

module.exports = { createBackup, restoreBackup };
