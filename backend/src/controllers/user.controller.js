const { User } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { recordAudit } = require('../services/audit.service');
const { csvDocument } = require('../utils/csv');

/**
 * Get all users, with search/role filter and pagination (Admin Only)
 */
const getUsers = async (req, res, next) => {
  try {
    const { search, role, page = 1, limit = 10 } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const where = {};

    if (role && role !== 'ALL') {
      where.role = role;
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ];
    }

    const [users, total] = await Promise.all([
      User.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit
      }),
      User.count({ where })
    ]);

    return successResponse(res, 'Users retrieved successfully', {
      users,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        pages: Math.ceil(total / parsedLimit)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a user (Admin Only)
 * Note: Order/Address rows owned by this user cascade-delete (schema onDelete: Cascade).
 */
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await User.findUnique({ where: { id } });

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (user.role === 'ADMIN') {
      return errorResponse(res, 'Cannot delete an admin account', 400);
    }

    await User.delete({ where: { id } });

    return successResponse(res, 'User deleted successfully', null);
  } catch (error) {
    next(error);
  }
};


/* ------------------------------------------------------------ roles */

const VALID_ROLES = ['USER', 'ASTROLOGER', 'ADMIN'];

/**
 * PATCH /users/:id/role (Admin Only)
 *
 * Two guards exist because both failure modes are unrecoverable from the UI:
 *  - an admin cannot change their own role, so a mis-click cannot demote the
 *    person doing the clicking;
 *  - the last remaining admin cannot be demoted, because nobody would be left
 *    who could promote anyone back.
 */
const updateUserRole = async (req, res, next) => {
  try {
    const role = String((req.body && req.body.role) || '').toUpperCase();

    if (!VALID_ROLES.includes(role)) {
      return errorResponse(res, `role must be one of ${VALID_ROLES.join(', ')}`, 400);
    }
    if (req.params.id === req.user.id) {
      return errorResponse(res, 'You cannot change your own role', 400);
    }

    const user = await User.findUnique({ where: { id: req.params.id }, select: { id: true, role: true, email: true } });
    if (!user) return errorResponse(res, 'User not found', 404);

    if (user.role === role) {
      return successResponse(res, 'Role unchanged', { user: { id: user.id, role } });
    }

    if (user.role === 'ADMIN' && role !== 'ADMIN') {
      const admins = await User.count({ where: { role: 'ADMIN' } });
      if (admins <= 1) {
        return errorResponse(res, 'This is the only admin account; promote someone else first', 409);
      }
    }

    const updated = await User.update({
      where: { id: user.id },
      data: { role },
      select: { id: true, email: true, role: true }
    });

    await recordAudit({
      actor: req.user,
      action: 'user.role_changed',
      entityType: 'user',
      entityId: user.id,
      metadata: { email: user.email, from: user.role, to: role },
      req
    });

    return successResponse(res, 'Role updated', { user: updated });
  } catch (error) {
    return next(error);
  }
};


/**
 * GET /users/admin/export (Admin Only)
 *
 * The customer list as CSV. Password hashes, tokens and refresh tokens are never
 * selected — a report is not a reason to move secrets out of the database.
 */
const exportUsersCsv = async (req, res, next) => {
  try {
    const MAX_ROWS = 5000;

    const users = await User.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: MAX_ROWS,
      select: {
        name: true,
        email: true,
        phone: true,
        role: true,
        phoneVerified: true,
        createdAt: true
      }
    });

    const header = ['Name', 'Email', 'Phone', 'Role', 'Phone verified', 'Joined'];

    const rows = users.map((user) => [
      user.name,
      user.email,
      user.phone,
      user.role,
      user.phoneVerified ? 'yes' : 'no',
      user.createdAt ? new Date(user.createdAt).toISOString() : ''
    ]);

    const csv = csvDocument(header, rows);

    await recordAudit({
      actor: req.user,
      action: 'users.export',
      entityType: 'user',
      metadata: { rowCount: users.length, truncated: users.length === MAX_ROWS },
      req
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="customers.csv"');
    // This file is a list of customers: never let a shared cache keep a copy.
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(csv);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  updateUserRole,
  getUsers,
  deleteUser,
  exportUsersCsv
};
