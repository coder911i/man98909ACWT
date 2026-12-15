const { User } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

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

module.exports = {
  getUsers,
  deleteUser
};
