const { prisma, Coupon, Category, Product, ProductOptionGroup, Order } = require('../models');
const { csvDocument } = require('../utils/csv');
const { recordAudit } = require('../services/audit.service');
const { successResponse, errorResponse } = require('../utils/response');
const { resolveCouponDiscount } = require('../services/coupon.service');
const { priceItem, round2 } = require('../services/orderItemPricing');

const VALID_DISCOUNT_TYPES = ['percentage', 'fixed'];
const VALID_APPLICABILITY = ['all', 'category', 'product'];

const COUPON_INCLUDE = {
  categories: { select: { id: true, name: true, slug: true } },
  products: { select: { id: true, name: true, slug: true } }
};

const toBool = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return value === true || value === 'true';
};

/**
 * Validate + build the discountType/discountValue/applicability/scope
 * portion of a create or update payload. Returns { data, error } — `data`
 * is the partial Prisma `data` object to spread in, `error` is a
 * [message, statusCode] pair to short-circuit with, or null.
 *
 * `relationOp` picks the Prisma relation verb: "connect" for a fresh
 * `create()` (nothing to replace yet), "set" for an `update()` (replaces
 * the coupon's existing category/product scope wholesale).
 */
const buildCouponData = async (
  { discountType, discountValue, maxDiscountAmount, minOrderAmount, applicability, categoryIds, productIds },
  relationOp = 'set'
) => {
  const data = {};

  if (discountType !== undefined) {
    if (!VALID_DISCOUNT_TYPES.includes(discountType)) {
      return { error: [`discountType must be one of: ${VALID_DISCOUNT_TYPES.join(', ')}`, 400] };
    }
    data.discountType = discountType;
  }

  if (discountValue !== undefined) {
    const parsedValue = parseFloat(discountValue);
    if (Number.isNaN(parsedValue) || parsedValue <= 0) {
      return { error: ['discountValue must be a positive number', 400] };
    }
    if ((discountType || 'percentage') === 'percentage' && parsedValue > 100) {
      return { error: ['A percentage discount cannot exceed 100', 400] };
    }
    data.discountValue = parsedValue;
  }

  if (maxDiscountAmount !== undefined) {
    data.maxDiscountAmount =
      maxDiscountAmount === null || maxDiscountAmount === '' ? null : parseFloat(maxDiscountAmount);
  }

  if (minOrderAmount !== undefined) {
    const parsedMin = parseFloat(minOrderAmount);
    data.minOrderAmount = Number.isNaN(parsedMin) ? 0 : parsedMin;
  }

  if (applicability !== undefined) {
    if (!VALID_APPLICABILITY.includes(applicability)) {
      return { error: [`applicability must be one of: ${VALID_APPLICABILITY.join(', ')}`, 400] };
    }
    data.applicability = applicability;

    const clearOther = relationOp === 'set' ? { set: [] } : undefined;

    if (applicability === 'category') {
      if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
        return { error: ['categoryIds is required when applicability is "category"', 400] };
      }
      const found = await Category.findMany({ where: { id: { in: categoryIds } } });
      if (found.length !== new Set(categoryIds).size) {
        return { error: ['One or more categoryIds are invalid', 400] };
      }
      data.categories = { [relationOp]: categoryIds.map((id) => ({ id })) };
      if (clearOther) data.products = clearOther;
    } else if (applicability === 'product') {
      if (!Array.isArray(productIds) || productIds.length === 0) {
        return { error: ['productIds is required when applicability is "product"', 400] };
      }
      const found = await Product.findMany({ where: { id: { in: productIds } } });
      if (found.length !== new Set(productIds).size) {
        return { error: ['One or more productIds are invalid', 400] };
      }
      data.products = { [relationOp]: productIds.map((id) => ({ id })) };
      if (clearOther) data.categories = clearOther;
    } else if (clearOther) {
      data.categories = clearOther;
      data.products = clearOther;
    }
  }

  return { data };
};

/**
 * Create a coupon (Admin Only)
 */
const createCoupon = async (req, res, next) => {
  try {
    const {
      code,
      description,
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderAmount,
      applicability,
      categoryIds,
      productIds,
      isSingleUse,
      requiresLogin,
      isActive,
      expiresAt
    } = req.body;

    if (!code || !code.trim()) {
      return errorResponse(res, 'Please provide a coupon code', 400);
    }
    if (discountType === undefined || discountValue === undefined) {
      return errorResponse(res, 'Please provide discountType and discountValue', 400);
    }
    if (!applicability) {
      return errorResponse(res, 'Please provide applicability ("all", "category", or "product")', 400);
    }

    const normalizedCode = code.trim().toUpperCase();
    const existing = await Coupon.findUnique({ where: { code: normalizedCode } });
    if (existing) {
      return errorResponse(res, `A coupon with code '${normalizedCode}' already exists`, 400);
    }

    const { data: scopedData, error } = await buildCouponData(
      { discountType, discountValue, maxDiscountAmount, minOrderAmount, applicability, categoryIds, productIds },
      'connect'
    );
    if (error) return errorResponse(res, error[0], error[1]);

    if (expiresAt) {
      const parsedExpiry = new Date(expiresAt);
      if (Number.isNaN(parsedExpiry.getTime())) {
        return errorResponse(res, 'expiresAt must be a valid date', 400);
      }
    }

    const coupon = await Coupon.create({
      data: {
        code: normalizedCode,
        description: description || null,
        isSingleUse: toBool(isSingleUse),
        requiresLogin: toBool(requiresLogin),
        isActive: toBool(isActive, true),
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        ...scopedData
      },
      include: COUPON_INCLUDE
    });

    return successResponse(res, 'Coupon created successfully', coupon, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * List all coupons, with search/filters and pagination (Admin Only)
 */
const getCoupons = async (req, res, next) => {
  try {
    const { search, isActive, applicability, page = 1, limit = 10 } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const where = {};
    if (search) {
      where.OR = [{ code: { contains: search.toUpperCase() } }, { description: { contains: search } }];
    }
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }
    if (applicability && applicability !== 'ALL') {
      if (!VALID_APPLICABILITY.includes(applicability)) {
        return errorResponse(res, `applicability must be one of: ${VALID_APPLICABILITY.join(', ')}`, 400);
      }
      where.applicability = applicability;
    }

    const [coupons, total] = await Promise.all([
      Coupon.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit,
        include: COUPON_INCLUDE
      }),
      Coupon.count({ where })
    ]);

    return successResponse(res, 'Coupons retrieved successfully', {
      coupons,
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
 * Get a single coupon by ID (Admin Only)
 */
const getCouponById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const coupon = await Coupon.findUnique({ where: { id }, include: COUPON_INCLUDE });
    if (!coupon) {
      return errorResponse(res, 'Coupon not found', 404);
    }

    return successResponse(res, 'Coupon retrieved successfully', coupon);
  } catch (error) {
    next(error);
  }
};

/**
 * Update a coupon (Admin Only)
 */
const updateCoupon = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      code,
      description,
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderAmount,
      applicability,
      categoryIds,
      productIds,
      isSingleUse,
      requiresLogin,
      isActive,
      expiresAt
    } = req.body;

    const coupon = await Coupon.findUnique({ where: { id } });
    if (!coupon) {
      return errorResponse(res, 'Coupon not found', 404);
    }

    const data = {};

    if (code !== undefined) {
      if (!code.trim()) {
        return errorResponse(res, 'Coupon code cannot be empty', 400);
      }
      const normalizedCode = code.trim().toUpperCase();
      if (normalizedCode !== coupon.code) {
        const existing = await Coupon.findUnique({ where: { code: normalizedCode } });
        if (existing) {
          return errorResponse(res, `A coupon with code '${normalizedCode}' already exists`, 400);
        }
      }
      data.code = normalizedCode;
    }

    if (description !== undefined) data.description = description || null;
    if (isSingleUse !== undefined) data.isSingleUse = toBool(isSingleUse);
    if (requiresLogin !== undefined) data.requiresLogin = toBool(requiresLogin);
    if (isActive !== undefined) data.isActive = toBool(isActive);

    if (expiresAt !== undefined) {
      if (expiresAt === null || expiresAt === '') {
        data.expiresAt = null;
      } else {
        const parsedExpiry = new Date(expiresAt);
        if (Number.isNaN(parsedExpiry.getTime())) {
          return errorResponse(res, 'expiresAt must be a valid date', 400);
        }
        data.expiresAt = parsedExpiry;
      }
    }

    const { data: scopedData, error } = await buildCouponData({
      discountType,
      discountValue: discountValue !== undefined ? discountValue : undefined,
      maxDiscountAmount,
      minOrderAmount,
      applicability,
      categoryIds,
      productIds
    });
    if (error) return errorResponse(res, error[0], error[1]);

    Object.assign(data, scopedData);

    const updatedCoupon = await Coupon.update({
      where: { id },
      data,
      include: COUPON_INCLUDE
    });

    return successResponse(res, 'Coupon updated successfully', updatedCoupon);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a coupon (Admin Only). Blocked once the coupon has actually been
 * used on an order — deactivate it instead so order history stays intact.
 */
const deleteCoupon = async (req, res, next) => {
  try {
    const { id } = req.params;

    const coupon = await Coupon.findUnique({ where: { id } });
    if (!coupon) {
      return errorResponse(res, 'Coupon not found', 404);
    }

    const usedInOrder = await Order.findFirst({ where: { couponId: id } });
    if (usedInOrder) {
      return errorResponse(
        res,
        'Cannot delete coupon: it has already been used on an order. Deactivate it instead.',
        400
      );
    }

    await Coupon.delete({ where: { id } });

    return successResponse(res, 'Coupon deleted successfully', {});
  } catch (error) {
    next(error);
  }
};

/**
 * List coupons currently redeemable against a given product — either
 * store-wide, scoped to the product's category, or scoped to the product
 * itself (Public). Exhausted single-use, inactive, and expired coupons are
 * excluded so nothing shown here can actually fail at checkout.
 */
const getCouponsForProduct = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const product = await Product.findUnique({ where: { id: productId } });
    if (!product) {
      return errorResponse(res, 'Product not found', 404);
    }

    const now = new Date();

    const coupons = await Coupon.findMany({
      where: {
        isActive: true,
        requiresLogin: false,
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
        AND: [
          { OR: [{ isSingleUse: false }, { usedCount: 0 }] },
          {
            OR: [
              { applicability: 'all' },
              { applicability: 'category', categories: { some: { id: product.categoryId } } },
              { applicability: 'product', products: { some: { id: product.id } } }
            ]
          }
        ]
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        code: true,
        description: true,
        discountType: true,
        discountValue: true,
        maxDiscountAmount: true,
        minOrderAmount: true,
        expiresAt: true
      }
    });

    return successResponse(res, 'Coupons retrieved successfully', coupons);
  } catch (error) {
    next(error);
  }
};

/**
 * Preview a coupon's discount against a set of items, without redeeming it
 * (Public). The same resolution logic runs again — for real, inside the
 * order transaction — when the order is actually placed.
 */
const validateCoupon = async (req, res, next) => {
  try {
    const { code, items } = req.body;

    if (!code || !code.trim()) {
      return errorResponse(res, 'Please provide a coupon code', 400);
    }
    if (!Array.isArray(items) || items.length === 0) {
      return errorResponse(res, 'items is required and must be a non-empty array of { productId, quantity }', 400);
    }

    const productIds = items.map((i) => i.productId);
    const products = await Product.findMany({ where: { id: { in: productIds } } });
    const productById = new Map(products.map((p) => [p.id, p]));

    // Priced with the buyer's chosen options, exactly as the order will be.
    const optionGroups = await ProductOptionGroup.findMany({
      where: { productId: { in: productIds } },
      include: { choices: true }
    });
    const groupsByProduct = new Map();
    for (const group of optionGroups) {
      const list = groupsByProduct.get(group.productId) || [];
      list.push(group);
      groupsByProduct.set(group.productId, list);
    }

    const lineItems = [];
    let subtotal = 0;

    for (const item of items) {
      const product = productById.get(item.productId);
      if (!product) {
        return errorResponse(res, `Product with ID ${item.productId} not found`, 404);
      }
      const quantity = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
      const { lineTotal } = priceItem(product, quantity, item.selectedChoiceIds || [], groupsByProduct.get(product.id) || [], {
        enforceRequired: false
      });
      subtotal = round2(subtotal + lineTotal);
      lineItems.push({ productId: product.id, categoryId: product.categoryId, lineTotal });
    }

    const { coupon, discountAmount } = await resolveCouponDiscount(prisma, code, lineItems, { user: req.user });

    return successResponse(res, 'Coupon applied successfully', {
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: Number(coupon.discountValue),
      discountAmount,
      subtotal,
      finalAmount: Math.max(subtotal - discountAmount, 0)
    });
  } catch (error) {
    if (error.statusCode) {
      return errorResponse(res, error.message, error.statusCode);
    }
    next(error);
  }
};

/**
 * The coupon advertised by the "log in to get a discount" pop-up (Public):
 * the best active login-only coupon. Only what the UI needs is exposed.
 */
const getLoginOffer = async (req, res, next) => {
  try {
    const now = new Date();
    const coupons = await Coupon.findMany({
      where: {
        isActive: true,
        requiresLogin: true,
        applicability: 'all',
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
        AND: [{ OR: [{ isSingleUse: false }, { usedCount: 0 }] }]
      },
      select: {
        code: true,
        description: true,
        discountType: true,
        discountValue: true,
        maxDiscountAmount: true,
        minOrderAmount: true,
        expiresAt: true
      }
    });

    // Prefer the biggest percentage so the pop-up shows the best deal.
    coupons.sort((a, b) => Number(b.discountValue) - Number(a.discountValue));

    return successResponse(res, 'Login offer retrieved successfully', coupons[0] || null);
  } catch (error) {
    next(error);
  }
};


/**
 * GET /coupons/admin/export (Admin Only)
 *
 * The coupon list as CSV. `usedCount` is the number of orders that consumed the
 * coupon, so the report shows what a campaign actually did rather than only what
 * was configured.
 */
const exportCouponsCsv = async (req, res, next) => {
  try {
    const MAX_ROWS = 5000;

    const coupons = await Coupon.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: MAX_ROWS,
      select: {
        code: true,
        description: true,
        discountType: true,
        discountValue: true,
        maxDiscountAmount: true,
        minOrderAmount: true,
        applicability: true,
        isActive: true,
        usedCount: true,
        expiresAt: true,
        createdAt: true
      }
    });

    const header = [
      'Code', 'Description', 'Type', 'Value', 'Max discount', 'Min order',
      'Applies to', 'Active', 'Times used', 'Expires', 'Created'
    ];

    const rows = coupons.map((coupon) => [
      coupon.code,
      coupon.description,
      coupon.discountType,
      coupon.discountValue,
      coupon.maxDiscountAmount,
      coupon.minOrderAmount,
      coupon.applicability,
      coupon.isActive ? 'yes' : 'no',
      coupon.usedCount,
      coupon.expiresAt ? new Date(coupon.expiresAt).toISOString() : '',
      coupon.createdAt ? new Date(coupon.createdAt).toISOString() : ''
    ]);

    const csv = csvDocument(header, rows);

    await recordAudit({
      actor: req.user,
      action: 'coupons.export',
      entityType: 'coupon',
      metadata: { rowCount: coupons.length, truncated: coupons.length === MAX_ROWS },
      req
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="coupons.csv"');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(csv);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getLoginOffer,
  createCoupon,
  getCoupons,
  getCouponById,
  updateCoupon,
  deleteCoupon,
  getCouponsForProduct,
  validateCoupon,
  exportCouponsCsv
};
