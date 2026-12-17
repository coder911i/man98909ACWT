const { v4: uuidv4 } = require('uuid');
const { prisma, Product, Category, Subcategory, OrderItem, Review } = require('../models');
const { importProducts } = require('../services/productImport.service');
const { successResponse, errorResponse } = require('../utils/response');
const { getCheckoutSettings } = require('../services/settings.service');
const { buildAuditData, recordAudit } = require('../services/audit.service');
const { csvDocument } = require('../utils/csv');
const { AuditLog } = require('../models');
const { removeAllVideoFiles } = require('../services/productVideoStorage');

/**
 * Generate a URL-friendly slug from string
 */
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};

/**
 * Attach a `reviewSummary` (average rating + review count) to each product
 * in a list, computed in one batched query rather than one per product.
 */
const attachReviewSummaries = async (products) => {
  if (products.length === 0) return products;

  const grouped = await Review.groupBy({
    by: ['productId'],
    where: { productId: { in: products.map((p) => p.id) } },
    _avg: { rating: true },
    _count: true
  });

  const summaryById = new Map(
    grouped.map((g) => [g.productId, { averageRating: g._avg.rating || 0, totalReviews: g._count }])
  );

  return products.map((product) => ({
    ...product,
    reviewSummary: summaryById.get(product.id) || { averageRating: 0, totalReviews: 0 }
  }));
};

/**
 * Create a new product (Admin Only)
 */
const createProduct = async (req, res, next) => {
  try {
    const {
      categoryId,
      subcategoryId,
      name,
      slug,
      description,
      price,
      mrp,
      mukhiCount,
      origin,
      isCertified,
      isFeatured,
      isBestSeller,
      metaTitle,
      metaDescription,
      metaKeywords,
      certificationUrl,
      // PRD 15/16
      authenticityStatus,
      sourceInfo,
      qualityGrade,
      testingInfo,
      certificateLab,
      certificateNumber,
      certificateDate,
      // PRD 17
      carat,
      colour,
      beadCount,
      lengthMm,
      beadSizeMm,
      braceletSizes,
      material,
      stockQuantity,
      status
    } = req.body;

    // Validation
    if (!categoryId || !name || price === undefined) {
      return errorResponse(res, 'Please provide categoryId, name, and price', 400);
    }

    // Verify Category exists
    const categoryExists = await Category.findUnique({
      where: { id: categoryId }
    });
    if (!categoryExists) {
      return errorResponse(res, `Category with ID ${categoryId} not found`, 404);
    }

    // Verify Subcategory exists if provided
    if (subcategoryId) {
      const subcategoryExists = await Subcategory.findUnique({
        where: { id: subcategoryId }
      });
      if (!subcategoryExists) {
        return errorResponse(res, `Subcategory with ID ${subcategoryId} not found`, 404);
      }
    }

    // Generate/format slug
    const productSlug = slug ? slugify(slug) : slugify(name);

    // Check slug uniqueness
    const slugExists = await Product.findUnique({ where: { slug: productSlug } });
    if (slugExists) {
      return errorResponse(res, `Product with name or slug '${productSlug}' already exists`, 400);
    }

    // Generate UUID in Node before insert (UUID v4)
    const productId = uuidv4();

    // Create product
    const newProduct = await Product.create({
      data: {
        id: productId,
        categoryId,
        subcategoryId: subcategoryId || null,
        name,
        slug: productSlug,
        description: description || null,
        price: parseFloat(price),
        mrp: mrp !== undefined && mrp !== null && mrp !== '' ? parseFloat(mrp) : null,
        mukhiCount: mukhiCount ? parseInt(mukhiCount, 10) : null,
        origin: origin || null,
        isCertified: isCertified === true || isCertified === 'true',
        isFeatured: isFeatured === true || isFeatured === 'true',
        isBestSeller: isBestSeller === true || isBestSeller === 'true',
        // PRD H6.14 - null when empty, so the generated title/description is used.
        metaTitle: metaTitle ? String(metaTitle).trim().slice(0, 70) || null : null,
        metaDescription: metaDescription ? String(metaDescription).trim().slice(0, 160) || null : null,
        metaKeywords: metaKeywords ? String(metaKeywords).trim().slice(0, 255) || null : null,
        certificationUrl: certificationUrl || null,
        authenticityStatus: authenticityStatus || null,
        sourceInfo: sourceInfo || null,
        qualityGrade: qualityGrade || null,
        testingInfo: testingInfo || null,
        certificateLab: certificateLab || null,
        certificateNumber: certificateNumber || null,
        certificateDate: certificateDate ? new Date(certificateDate) : null,
        carat: carat || null,
        colour: colour || null,
        beadCount: beadCount === undefined || beadCount === '' ? null : Number(beadCount),
        lengthMm: lengthMm || null,
        beadSizeMm: beadSizeMm || null,
        braceletSizes: braceletSizes || null,
        material: material || null,
        stockQuantity: stockQuantity ? parseInt(stockQuantity, 10) : 0,
        status: status || 'draft'
      },
      include: {
        category: true,
        subcategory: true
      }
    });

    return successResponse(res, 'Product created successfully', newProduct, 201);
  } catch (error) {
    next(error);
  }
};

const MIN_SEARCH_LENGTH = 2;
const MAX_SEARCH_LENGTH = 100;
const PUBLIC_MAX_LIMIT = 50;
const ADMIN_MAX_LIMIT = 100;

const isAdminRequest = (req) => Boolean(req.user && req.user.role === 'ADMIN');

// A product is publicly visible only while its category - and its
// subcategory, if it has one - are not hidden from the admin panel.
const PUBLIC_VISIBILITY = {
  category: { isActive: true },
  OR: [{ subcategoryId: null }, { subcategory: { isActive: true } }]
};

const isProductHidden = (product) =>
  !product.category?.isActive || Boolean(product.subcategory && !product.subcategory.isActive);

/**
 * Normalise a raw search term: trimmed, whitespace-collapsed, length-capped,
 * and null when too short to be a meaningful query (so a stray single
 * character doesn't turn into a match-everything scan).
 */
const normaliseSearch = (raw) => {
  if (typeof raw !== 'string') return null;
  const term = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_SEARCH_LENGTH);
  // A lone digit is still meaningful here ("5" → 5 mukhi)
  return term.length >= MIN_SEARCH_LENGTH || /^\d$/.test(term) ? term : null;
};

/**
 * Prisma OR-conditions matching a search term against the product's own
 * text fields plus its category/subcategory names. A query like "5 mukhi",
 * "mukhi 5" or a bare "5" also matches on mukhiCount.
 */
const buildSearchConditions = (term) => {
  const conditions = [
    { name: { contains: term } },
    { description: { contains: term } },
    { origin: { contains: term } },
    { category: { name: { contains: term } } },
    { subcategory: { name: { contains: term } } }
  ];

  const mukhiMatch = term.match(/^(\d{1,2})(\s*mukhi)?$/i) || term.match(/^mukhi\s*(\d{1,2})$/i);
  if (mukhiMatch) {
    conditions.push({ mukhiCount: parseInt(mukhiMatch[1], 10) });
  }

  return conditions;
};

/**
 * Get all products (Public with filters, pagination, and sorting).
 * Public callers never see draft products; an authenticated admin sees
 * every status and can filter by any of them.
 */
const getProducts = async (req, res, next) => {
  try {
    const {
      categoryId,
      categorySlug,
      subcategoryId,
      subcategorySlug,
      priceMin,
      priceMax,
      origin,
      status,
      mukhiCount,
      isCertified,
      isFeatured,
      isBestSeller,
      metaTitle,
      metaDescription,
      metaKeywords,
      beadSizeMm,
      material,
      search,
      sortBy,
      page = 1,
      limit = 10
    } = req.query;

    const isAdmin = isAdminRequest(req);
    const maxLimit = isAdmin ? ADMIN_MAX_LIMIT : PUBLIC_MAX_LIMIT;
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), maxLimit);
    const skip = (parsedPage - 1) * parsedLimit;

    // Build filter object
    const where = {};

    // Filter by Category ID
    if (categoryId) {
      where.categoryId = categoryId;
    }

    // Filter by Category Slug
    if (categorySlug) {
      where.category = {
        slug: categorySlug
      };
    }

    // Filter by Subcategory ID
    if (subcategoryId) {
      where.subcategoryId = subcategoryId;
    }

    // Filter by Subcategory Slug
    if (subcategorySlug) {
      where.subcategory = {
        slug: subcategorySlug
      };
    }

    // Filter by Price Range
    if (priceMin !== undefined || priceMax !== undefined) {
      where.price = {};
      if (priceMin !== undefined) {
        where.price.gte = parseFloat(priceMin);
      }
      if (priceMax !== undefined) {
        where.price.lte = parseFloat(priceMax);
      }
    }

    // Exact filters
    if (origin) where.origin = origin;
    // Drafts are admin-only; the public may still narrow to active / out_of_stock
    if (isAdmin) {
      if (status) where.status = status;
    } else if (status && status !== 'draft') {
      where.status = status;
    } else {
      where.status = { not: 'draft' };
    }
    if (beadSizeMm) where.beadSizeMm = beadSizeMm;
    // The shop sends a Material filter; without this the choice was silently
    // ignored and the customer got the unfiltered list.
    if (material) where.material = material;
    if (mukhiCount) {
      where.mukhiCount = parseInt(mukhiCount, 10);
    }
    if (isCertified !== undefined) {
      where.isCertified = isCertified === 'true' || isCertified === true;
    }

    // Anything under a hidden category/subcategory is admin-only. Uses AND so it
    // can't collide with the search OR below.
    if (!isAdmin) {
      where.AND = [PUBLIC_VISIBILITY];
    }

    // Search across name, description, origin and category/subcategory names
    const searchTerm = normaliseSearch(search);
    if (searchTerm) {
      where.OR = buildSearchConditions(searchTerm);
    }

    // Define Sorting
    let orderBy = { createdAt: 'desc' }; // default: newest
    if (sortBy === 'priceAsc') {
      orderBy = { price: 'asc' };
    } else if (sortBy === 'priceDesc') {
      orderBy = { price: 'desc' };
    } else if (sortBy === 'nameAsc') {
      orderBy = { name: 'asc' };
    }

    // Query DB
    const [products, total] = await Promise.all([
      Product.findMany({
        where,
        orderBy,
        skip,
        take: parsedLimit,
        include: {
          category: true,
          subcategory: true,
          images: {
            where: { isPrimary: true },
            take: 1
          }
        }
      }),
      Product.count({ where })
    ]);

    const totalPages = Math.ceil(total / parsedLimit);
    const productsWithReviews = await attachReviewSummaries(products);

    return successResponse(res, 'Products retrieved successfully', {
      products: productsWithReviews,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        pages: totalPages
      }
    });
  } catch (error) {
    next(error);
  }
};

const DEFAULT_MIN_RATING = 3;

/**
 * Highly rated products across every category and subcategory (Public).
 * A product qualifies when its average review rating is strictly above
 * `minRating` (default 3). Drafts and anything under a hidden category or
 * subcategory are left out. Best rated first, ties broken by review count.
 */
const getTopRatedProducts = async (req, res, next) => {
  try {
    const parsedMin = parseFloat(req.query.minRating);
    const minRating = Number.isFinite(parsedMin) ? Math.min(Math.max(parsedMin, 0), 5) : DEFAULT_MIN_RATING;
    const parsedPage = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const parsedLimit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), PUBLIC_MAX_LIMIT);

    const rated = await Review.groupBy({
      by: ['productId'],
      having: { rating: { _avg: { gt: minRating } } },
      _avg: { rating: true },
      _count: true
    });

    const eligible = rated.length
      ? await Product.findMany({
          where: {
            id: { in: rated.map((r) => r.productId) },
            status: { not: 'draft' },
            AND: [PUBLIC_VISIBILITY]
          },
          select: { id: true }
        })
      : [];

    const eligibleIds = new Set(eligible.map((p) => p.id));
    const ranked = rated
      .filter((r) => eligibleIds.has(r.productId))
      .sort((a, b) => b._avg.rating - a._avg.rating || b._count - a._count);

    const total = ranked.length;
    const pageRows = ranked.slice((parsedPage - 1) * parsedLimit, parsedPage * parsedLimit);

    const products = pageRows.length
      ? await Product.findMany({
          where: { id: { in: pageRows.map((r) => r.productId) } },
          include: {
            category: true,
            subcategory: true,
            images: { where: { isPrimary: true }, take: 1 }
          }
        })
      : [];

    const productById = new Map(products.map((p) => [p.id, p]));
    const items = pageRows
      .filter((r) => productById.has(r.productId))
      .map((r) => ({
        ...productById.get(r.productId),
        reviewSummary: { averageRating: r._avg.rating, totalReviews: r._count }
      }));

    return successResponse(res, 'Top rated products retrieved successfully', {
      products: items,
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

const SUGGEST_DEFAULT_LIMIT = 6;
const SUGGEST_MAX_LIMIT = 10;

const suggestSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  status: true,
  category: { select: { name: true, slug: true } },
  images: {
    where: { isPrimary: true },
    take: 1,
    select: { imageUrl: true, thumbUrl: true }
  }
};

/**
 * Rank a product name against the query: exact > prefix > word-prefix >
 * substring > no name match (matched only via description/category/etc).
 */
const nameMatchRank = (name, term) => {
  const n = name.toLowerCase();
  const t = term.toLowerCase();
  if (n === t) return 0;
  if (n.startsWith(t)) return 1;
  if (n.split(/[\s\-/]+/).some((word) => word.startsWith(t))) return 2;
  if (n.includes(t)) return 3;
  return 4;
};

/**
 * Type-ahead suggestions for the header search (Public). Returns a small,
 * slim payload (no reviews / descriptions) ranked so products whose names
 * match the query come before those matching only on other fields.
 */
const suggestProducts = async (req, res, next) => {
  try {
    const term = normaliseSearch(req.query.q);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || SUGGEST_DEFAULT_LIMIT, 1),
      SUGGEST_MAX_LIMIT
    );

    if (!term) {
      return successResponse(res, 'Suggestions retrieved successfully', { suggestions: [] });
    }

    const baseWhere = { status: { not: 'draft' }, AND: [PUBLIC_VISIBILITY] };

    // Name matches first; only fall back to the broader (costlier) match
    // across description/category/etc when names alone don't fill the list.
    const nameMatches = await Product.findMany({
      where: { ...baseWhere, name: { contains: term } },
      take: limit * 3,
      select: suggestSelect
    });

    let candidates = nameMatches;
    if (nameMatches.length < limit) {
      const otherMatches = await Product.findMany({
        where: {
          ...baseWhere,
          id: { notIn: nameMatches.map((p) => p.id) },
          OR: buildSearchConditions(term)
        },
        orderBy: { createdAt: 'desc' },
        take: limit - nameMatches.length,
        select: suggestSelect
      });
      candidates = nameMatches.concat(otherMatches);
    }

    const suggestions = candidates
      .map((product) => ({ product, rank: nameMatchRank(product.name, term) }))
      .sort((a, b) =>
        a.rank - b.rank ||
        // In-stock before out-of-stock, then shorter (closer) names first
        (a.product.status === 'active' ? 0 : 1) - (b.product.status === 'active' ? 0 : 1) ||
        a.product.name.length - b.product.name.length
      )
      .slice(0, limit)
      .map(({ product }) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        price: product.price,
        status: product.status,
        category: product.category,
        image: product.images[0] ? product.images[0].thumbUrl || product.images[0].imageUrl : null
      }));

    return successResponse(res, 'Suggestions retrieved successfully', { suggestions });
  } catch (error) {
    next(error);
  }
};

/**
 * Get product by ID or Slug (Public)
 */
const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // UUID pattern — if it matches treat as id, otherwise treat as slug
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const where = isUuid ? { id } : { slug: id };

    const product = await Product.findUnique({
      where,
      include: {
        category: true,
        subcategory: true,
        images: {
          orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }]
        },
        optionGroups: {
          orderBy: { displayOrder: 'asc' },
          include: { choices: { orderBy: { displayOrder: 'asc' } } }
        },
        // This product's own FAQs, in the order the admin arranged them
        faqs: {
          orderBy: { displayOrder: 'asc' },
          select: { id: true, question: true, answer: true }
        }
      }
    });

    if (!product || (!isAdminRequest(req) && isProductHidden(product))) {
      return errorResponse(res, 'Product not found', 404);
    }

    const reviewAggregate = await Review.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: true
    });

    return successResponse(res, 'Product retrieved successfully', {
      ...product,
      reviewSummary: {
        averageRating: reviewAggregate._avg.rating || 0,
        totalReviews: reviewAggregate._count
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Low-priced products offered at checkout as add-ons (Public). Only products priced at or below the
 * admin's "add-on price limit" (0 = no add-ons), active, visible, in stock, and simple enough to add
 * without choosing options (no required option group). `?exclude=id1,id2` leaves out what is already in the order.
 */
const getAddOns = async (req, res, next) => {
  try {
    const { addOnMaxPrice } = await getCheckoutSettings();
    if (!(addOnMaxPrice > 0)) return successResponse(res, 'Add-ons retrieved successfully', []);

    const exclude = String(req.query.exclude || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 20);

    const products = await Product.findMany({
      where: {
        status: 'active',
        price: { lte: addOnMaxPrice },
        stockQuantity: { gt: 0 },
        ...(exclude.length ? { id: { notIn: exclude } } : {}),
        AND: [PUBLIC_VISIBILITY],
        optionGroups: { none: { isRequired: true } }
      },
      orderBy: [{ price: 'asc' }, { createdAt: 'desc' }],
      take: 8,
      include: { images: { orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }], take: 1 } }
    });

    return successResponse(
      res,
      'Add-ons retrieved successfully',
      products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        price: Number(p.price),
        mrp: p.mrp == null ? null : Number(p.mrp),
        image: p.images && p.images[0] ? p.images[0].imageUrl : null
      }))
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * Suggested / "more like this" products for a given product (Public):
 * other active products from the same subcategory, and other active
 * products from the same category — each returned as its own group so the
 * frontend can label them separately, with the subcategory group excluded
 * from the category group to avoid showing the same product twice.
 */
const getRelatedProducts = async (req, res, next) => {
  try {
    const { id } = req.params;
    const limit = Math.min(parseInt(req.query.limit, 10) || 8, 20);

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const product = await Product.findUnique({
      where: isUuid ? { id } : { slug: id },
      include: { category: true, subcategory: true }
    });

    if (!product || (!isAdminRequest(req) && isProductHidden(product))) {
      return errorResponse(res, 'Product not found', 404);
    }

    const baseWhere = { status: 'active', id: { not: product.id }, AND: [PUBLIC_VISIBILITY] };
    const listInclude = {
      category: true,
      subcategory: true,
      images: { where: { isPrimary: true }, take: 1 }
    };

    const [subcategoryProducts, categoryProducts] = await Promise.all([
      product.subcategoryId
        ? Product.findMany({
            where: { ...baseWhere, subcategoryId: product.subcategoryId },
            orderBy: { createdAt: 'desc' },
            take: limit,
            include: listInclude
          })
        : Promise.resolve([]),
      Product.findMany({
        where: { ...baseWhere, categoryId: product.categoryId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: listInclude
      })
    ]);

    const shownIds = new Set(subcategoryProducts.map((p) => p.id));
    const dedupedCategoryProducts = categoryProducts.filter((p) => !shownIds.has(p.id)).slice(0, limit);

    const [subcategoryWithReviews, categoryWithReviews] = await Promise.all([
      attachReviewSummaries(subcategoryProducts),
      attachReviewSummaries(dedupedCategoryProducts)
    ]);

    return successResponse(res, 'Related products retrieved successfully', {
      subcategoryProducts: subcategoryWithReviews,
      categoryProducts: categoryWithReviews
    });
  } catch (error) {
    next(error);
  }
};

const VALID_STATUSES = ['active', 'draft', 'out_of_stock'];

/**
 * Update a product (Admin Only)
 */
const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      categoryId,
      subcategoryId,
      name,
      slug,
      description,
      price,
      mrp,
      mukhiCount,
      origin,
      isCertified,
      isFeatured,
      isBestSeller,
      metaTitle,
      metaDescription,
      metaKeywords,
      certificationUrl,
      // PRD 15/16
      authenticityStatus,
      sourceInfo,
      qualityGrade,
      testingInfo,
      certificateLab,
      certificateNumber,
      certificateDate,
      // PRD 17
      carat,
      colour,
      beadCount,
      lengthMm,
      beadSizeMm,
      // These two are written below; without them here every product update
      // threw "braceletSizes is not defined" and returned 500.
      braceletSizes,
      material,
      stockQuantity,
      status
    } = req.body;

    const product = await Product.findUnique({ where: { id } });
    if (!product) {
      return errorResponse(res, 'Product not found', 404);
    }

    const data = {};

    // Category / subcategory are validated together so a subcategory
    // always ends up belonging to the product's (possibly new) category
    const nextCategoryId = categoryId !== undefined ? categoryId : product.categoryId;

    if (categoryId !== undefined) {
      if (!categoryId) {
        return errorResponse(res, 'categoryId cannot be empty', 400);
      }
      const categoryExists = await Category.findUnique({ where: { id: categoryId } });
      if (!categoryExists) {
        return errorResponse(res, `Category with ID ${categoryId} not found`, 404);
      }
      data.categoryId = categoryId;
    }

    if (subcategoryId !== undefined) {
      if (subcategoryId === null) {
        data.subcategoryId = null;
      } else {
        const subcategoryExists = await Subcategory.findUnique({ where: { id: subcategoryId } });
        if (!subcategoryExists) {
          return errorResponse(res, `Subcategory with ID ${subcategoryId} not found`, 404);
        }
        if (subcategoryExists.categoryId !== nextCategoryId) {
          return errorResponse(res, 'Subcategory does not belong to the given category', 400);
        }
        data.subcategoryId = subcategoryId;
      }
    } else if (categoryId !== undefined && product.subcategoryId) {
      // Category changed but subcategory wasn't explicitly updated — make sure
      // the existing subcategory still belongs to the new category.
      const currentSubcategory = await Subcategory.findUnique({ where: { id: product.subcategoryId } });
      if (!currentSubcategory || currentSubcategory.categoryId !== nextCategoryId) {
        return errorResponse(
          res,
          'Product has a subcategory that does not belong to the new category. Please update subcategoryId as well.',
          400
        );
      }
    }

    if (name !== undefined) {
      if (!name) {
        return errorResponse(res, 'Product name cannot be empty', 400);
      }
      data.name = name;
    }

    if (slug !== undefined || name !== undefined) {
      const nextSlug = slug !== undefined ? slugify(slug) : slugify(name);

      if (!nextSlug) {
        return errorResponse(res, 'Failed to generate a valid slug. Please check the name or provide a slug.', 400);
      }

      if (nextSlug !== product.slug) {
        const slugExists = await Product.findUnique({ where: { slug: nextSlug } });
        if (slugExists) {
          return errorResponse(res, `Product with name or slug '${nextSlug}' already exists`, 400);
        }
      }

      data.slug = nextSlug;
    }

    if (description !== undefined) {
      data.description = description || null;
    }

    if (price !== undefined) {
      const parsedPrice = parseFloat(price);
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        return errorResponse(res, 'Price must be a valid non-negative number', 400);
      }
      data.price = parsedPrice;
    }

    if (mrp !== undefined) {
      if (mrp === null || mrp === '') {
        data.mrp = null;
      } else {
        const parsedMrp = parseFloat(mrp);
        if (Number.isNaN(parsedMrp) || parsedMrp < 0) {
          return errorResponse(res, 'mrp must be a valid non-negative number', 400);
        }
        data.mrp = parsedMrp;
      }
    }

    if (mukhiCount !== undefined) {
      if (mukhiCount === null) {
        data.mukhiCount = null;
      } else {
        const parsedMukhiCount = parseInt(mukhiCount, 10);
        if (Number.isNaN(parsedMukhiCount)) {
          return errorResponse(res, 'mukhiCount must be a valid integer', 400);
        }
        data.mukhiCount = parsedMukhiCount;
      }
    }

    if (origin !== undefined) {
      data.origin = origin || null;
    }

    if (isCertified !== undefined) {
      data.isCertified = isCertified === true || isCertified === 'true';
    }

    if (isFeatured !== undefined) {
      data.isFeatured = isFeatured === true || isFeatured === 'true';
    }

    if (isBestSeller !== undefined) {
      data.isBestSeller = isBestSeller === true || isBestSeller === 'true';
    }

    // PRD H6.14. An empty string clears the override and falls back to generated.
    if (metaTitle !== undefined) {
      data.metaTitle = String(metaTitle || '').trim().slice(0, 70) || null;
    }
    if (metaDescription !== undefined) {
      data.metaDescription = String(metaDescription || '').trim().slice(0, 160) || null;
    }
    if (metaKeywords !== undefined) {
      data.metaKeywords = String(metaKeywords || '').trim().slice(0, 255) || null;
    }

    if (certificationUrl !== undefined) {
    if (authenticityStatus !== undefined) data.authenticityStatus = authenticityStatus || null;
    if (sourceInfo !== undefined) data.sourceInfo = sourceInfo || null;
    if (qualityGrade !== undefined) data.qualityGrade = qualityGrade || null;
    if (testingInfo !== undefined) data.testingInfo = testingInfo || null;
    if (certificateLab !== undefined) data.certificateLab = certificateLab || null;
    if (certificateNumber !== undefined) data.certificateNumber = certificateNumber || null;
    if (certificateDate !== undefined) data.certificateDate = certificateDate ? new Date(certificateDate) : null;
    if (carat !== undefined) data.carat = carat || null;
    if (colour !== undefined) data.colour = colour || null;
    if (beadCount !== undefined) data.beadCount = beadCount === '' ? null : Number(beadCount);
    if (lengthMm !== undefined) data.lengthMm = lengthMm || null;
      data.certificationUrl = certificationUrl || null;
    }

    if (beadSizeMm !== undefined) {
      data.beadSizeMm = beadSizeMm || null;
    }

    if (braceletSizes !== undefined) {
      data.braceletSizes = braceletSizes || null;
    }

    if (material !== undefined) {
      data.material = material || null;
    }

    if (stockQuantity !== undefined) {
      const parsedStock = parseInt(stockQuantity, 10);
      if (Number.isNaN(parsedStock) || parsedStock < 0) {
        return errorResponse(res, 'stockQuantity must be a valid non-negative integer', 400);
      }
      data.stockQuantity = parsedStock;
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return errorResponse(res, `status must be one of: ${VALID_STATUSES.join(', ')}`, 400);
      }
      data.status = status;
    }

    const updatedProduct = await Product.update({
      where: { id },
      data,
      include: {
        category: true,
        subcategory: true
      }
    });

    return successResponse(res, 'Product updated successfully', updatedProduct);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete product (Admin Only)
 */
const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const productExists = await Product.findUnique({
      where: { id }
    });

    if (!productExists) {
      return errorResponse(res, 'Product not found', 404);
    }

    const orderedProduct = await OrderItem.findFirst({ where: { productId: id } });
    if (orderedProduct) {
      return errorResponse(
        res,
        'Cannot delete product: it already has orders placed against it.',
        400
      );
    }

    await Product.delete({
      where: { id }
    });
    // The database row goes with the product (cascade); the video file has to be removed here.
    await removeAllVideoFiles(id);

    return successResponse(res, 'Product deleted successfully', {});
  } catch (error) {
    next(error);
  }
};


/* ------------------------------------------------------------ inventory */

// Below this many units the admin screen flags the product as low stock. The
// storefront badge uses the same threshold, so the two never disagree.
const LOW_STOCK_THRESHOLD = 5;
const INVENTORY_MAX_ROWS = 100;
// A stock figure above this is a typo, not a real quantity, and would also
// overflow the DECIMAL column's practical range in reporting.
const MAX_STOCK_QUANTITY = 1000000;

const INVENTORY_SELECT = {
  id: true,
  name: true,
  slug: true,
  status: true,
  stockQuantity: true,
  price: true,
  updatedAt: true,
  category: { select: { id: true, name: true } }
};

/**
 * GET /products/admin/inventory
 *
 * Stock overview for the admin screen. `filter` is one of all | low | out:
 *   out -> nothing left, low -> at or below the threshold, all -> everything.
 */
const getInventory = async (req, res, next) => {
  try {
    const filter = String(req.query.filter || 'all').toLowerCase();
    const search = String(req.query.search || '').trim();
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

    const where = {};

    if (filter === 'out') where.stockQuantity = { lte: 0 };
    else if (filter === 'low') where.stockQuantity = { gt: 0, lte: LOW_STOCK_THRESHOLD };

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { slug: { contains: search } }
      ];
    }

    const [items, total, lowCount, outCount] = await Promise.all([
      Product.findMany({
        where,
        select: INVENTORY_SELECT,
        orderBy: [{ stockQuantity: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit
      }),
      Product.count({ where }),
      Product.count({ where: { stockQuantity: { gt: 0, lte: LOW_STOCK_THRESHOLD } } }),
      Product.count({ where: { stockQuantity: { lte: 0 } } })
    ]);

    return successResponse(res, 'Inventory retrieved successfully', {
      items,
      total,
      page,
      limit,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      summary: { low: lowCount, out: outCount }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /products/admin/inventory
 *
 * Sets stock for up to 100 products in one request. Every row is validated
 * before anything is written, so a single bad value cannot leave the batch
 * half-applied.
 */
const adjustInventory = async (req, res, next) => {
  try {
    const updates = req.body && req.body.updates;

    if (!Array.isArray(updates) || updates.length === 0) {
      return errorResponse(res, 'Send an array of { id, stockQuantity } updates', 400);
    }
    if (updates.length > INVENTORY_MAX_ROWS) {
      return errorResponse(res, `A single request may update at most ${INVENTORY_MAX_ROWS} products`, 400);
    }

    const seen = new Set();
    const cleaned = [];

    for (const row of updates) {
      const id = row && typeof row.id === 'string' ? row.id.trim() : '';
      const rawStock = row && row.stockQuantity;
      const blank =
        rawStock === null ||
        rawStock === undefined ||
        (typeof rawStock === 'string' && rawStock.trim() === '');

      if (!id) return errorResponse(res, 'Every update needs a product id', 400);
      if (blank) {
        return errorResponse(res, `stockQuantity is required (product ${id})`, 400);
      }

      // Number(), not parseInt(): parseInt('1.5') silently becomes 1, which
      // would write a stock figure the admin never entered.
      const stock = typeof rawStock === 'number' ? rawStock : Number(String(rawStock).trim());

      if (!Number.isInteger(stock) || stock < 0) {
        return errorResponse(res, `stockQuantity must be a non-negative integer (product ${id})`, 400);
      }
      if (stock > MAX_STOCK_QUANTITY) {
        return errorResponse(
          res,
          `stockQuantity must be ${MAX_STOCK_QUANTITY} or less (product ${id})`,
          400
        );
      }
      if (seen.has(id)) {
        return errorResponse(res, `Product ${id} appears twice in the same request`, 400);
      }

      seen.add(id);
      cleaned.push({ id, stockQuantity: stock });
    }

    const existing = await Product.findMany({
      where: { id: { in: cleaned.map((row) => row.id) } },
      select: { id: true, name: true, stockQuantity: true }
    });
    const known = new Set(existing.map((row) => row.id));
    const missing = cleaned.filter((row) => !known.has(row.id)).map((row) => row.id);
    if (missing.length > 0) {
      return errorResponse(res, `Unknown product id(s): ${missing.join(', ')}`, 404);
    }

    const before = new Map(existing.map((row) => [row.id, row]));

    // The audit row is part of the same transaction: a stock change that commits
    // without its record would be exactly the gap this table exists to close.
    const results = await prisma.$transaction([
      ...cleaned.map((row) =>
        Product.update({
          where: { id: row.id },
          data: { stockQuantity: row.stockQuantity },
          select: INVENTORY_SELECT
        })
      ),
      AuditLog.create({
        data: buildAuditData({
          actor: req.user,
          action: 'inventory.adjust',
          entityType: 'product',
          metadata: {
            count: cleaned.length,
            changes: cleaned.map((row) => ({
              productId: row.id,
              name: before.get(row.id) ? before.get(row.id).name : null,
              from: before.get(row.id) ? before.get(row.id).stockQuantity : null,
              to: row.stockQuantity
            }))
          },
          req
        })
      })
    ]);

    const updated = results.slice(0, cleaned.length);

    return successResponse(res, 'Inventory updated successfully', { updated });
  } catch (error) {
    return next(error);
  }
};


/**
 * GET /products/featured (public)
 *
 * The admin-curated homepage row (PRD R06). A product is only here because
 * someone marked it featured — there is no automatic rule that could quietly
 * promote a product.
 */
/**
 * GET /products/best-sellers
 *
 * PRD H1.4: Best Sellers, auto or manual with an admin override and a count.
 *
 * Two sources, merged:
 *  1. Admin override - products pinned with `isBestSeller`. These always lead,
 *     because a human decided they should.
 *  2. Auto - ranked by units actually sold, taken from order items on orders that
 *     were not cancelled. Computed at read time, so it is never stale and needs no
 *     nightly job.
 *
 * A product that appears in both is not duplicated; the override position wins.
 */
const getBestSellers = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 24);
    // mode=manual skips the sales ranking entirely, for an admin who wants only
    // what they pinned.
    const manualOnly = String(req.query.mode || '').toLowerCase() === 'manual';

    const include = { images: true, category: true, subcategory: true };

    const pinned = await Product.findMany({
      where: { isBestSeller: true, isActive: true },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include
    });

    if (manualOnly || pinned.length >= limit) {
      return successResponse(res, 'Best sellers retrieved successfully', {
        products: pinned.slice(0, limit),
        mode: 'manual'
      });
    }

    const remaining = limit - pinned.length;
    const pinnedIds = pinned.map((p) => p.id);

    // Units sold per product, best first. Only orders that actually completed
    // count; a cancelled order did not sell anything.
    const sold = await OrderItem.groupBy({
      by: ['productId'],
      where: {
        productId: { notIn: pinnedIds },
        order: { status: { notIn: ['cancelled'] } }
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: remaining
    });

    const rankedIds = sold.map((row) => row.productId).filter(Boolean);

    let auto = [];
    if (rankedIds.length > 0) {
      const found = await Product.findMany({
        where: { id: { in: rankedIds }, isActive: true },
        include
      });
      // findMany does not preserve the order of `in`, so restore the ranking.
      const byId = new Map(found.map((p) => [p.id, p]));
      auto = rankedIds.map((id) => byId.get(id)).filter(Boolean);
    }

    // Defensive dedupe: a product can be pinned between the two queries, or the
    // ranking can still name one that is already pinned. The PRD asks for a list
    // of products, not a list of slots.
    const seen = new Set();
    const products = [...pinned, ...auto].filter((product) => {
      if (!product || seen.has(product.id)) return false;
      seen.add(product.id);
      return true;
    }).slice(0, limit);

    return successResponse(res, 'Best sellers retrieved successfully', {
      products,
      mode: auto.length > 0 ? 'auto' : 'manual'
    });
  } catch (error) {
    return next(error);
  }
};

const getFeaturedProducts = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 24);

    const products = await Product.findMany({
      where: { isFeatured: true, isActive: true },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: { images: true, category: true, subcategory: true }
    });

    return successResponse(res, 'Featured products retrieved successfully', { products });
  } catch (error) {
    return next(error);
  }
};


/**
 * POST /products/admin/import (Admin Only)
 *
 * PRD B3: the counterpart to the CSV export. Dry run unless `commit=true`, and
 * rows are matched by SKU - a name is a label, a SKU is an identity.
 */
const importProductsCsv = async (req, res, next) => {
  try {
    // Accept either a raw text body (what a script sends) or a JSON { csv } field
    // (what the admin screen sends after reading the file in the browser).
    const csvText = typeof req.body === 'string' ? req.body : req.body?.csv;

    if (!csvText || typeof csvText !== 'string') {
      return errorResponse(res, 'Send the CSV as a JSON { csv } field', 400);
    }

    const commit = req.body?.commit === true || req.body?.commit === 'true';

    const result = await importProducts({
      csvText,
      commit,
      actorId: req.user?.id || null
    });

    if (!result.ok) {
      return errorResponse(res, result.error, 400);
    }

    // Every import is audited: who, when, and how many rows changed.
    await AuditLog.create({
      data: {
        actorId: req.user?.id || null,
        action: commit ? 'PRODUCT_IMPORT_COMMIT' : 'PRODUCT_IMPORT_DRY_RUN',
        entity: 'Product',
        entityId: null,
        detail: JSON.stringify(result.summary)
      }
    }).catch(() => {
      // The audit write must never fail the import that already happened.
    });

    return successResponse(
      res,
      commit ? 'Import applied' : 'Dry run complete - nothing was written',
      { committed: result.committed, summary: result.summary, report: result.report }
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /products/admin/export (Admin Only)
 *
 * Products as a CSV, for the "Reports: products" requirement. Same safety rules
 * as the sales report: one shared csv implementation, a row cap, and a private
 * cache header because the file describes the catalogue.
 */
const exportProductsCsv = async (req, res, next) => {
  try {
    const MAX_ROWS = 5000;

    const products = await Product.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: MAX_ROWS,
      include: { category: { select: { name: true } }, subcategory: { select: { name: true } } }
    });

    const header = [
      'Name', 'Slug', 'Category', 'Subcategory', 'Price', 'MRP', 'Stock',
      'Status', 'Featured', 'Mukhi', 'Material', 'Created'
    ];

    const rows = products.map((product) => [
      product.name,
      product.slug,
      product.category ? product.category.name : '',
      product.subcategory ? product.subcategory.name : '',
      product.price,
      product.mrp,
      product.stockQuantity,
      product.status,
      product.isFeatured ? 'yes' : 'no',
      product.mukhiCount,
      product.material,
      product.createdAt ? new Date(product.createdAt).toISOString() : ''
    ]);

    const csv = csvDocument(header, rows);

    await recordAudit({
      actor: req.user,
      action: 'products.export',
      entityType: 'product',
      metadata: { rowCount: products.length, truncated: products.length === MAX_ROWS },
      req
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="products.csv"');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(csv);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createProduct,
  getProducts,
  getBestSellers,
  importProductsCsv,
  getTopRatedProducts,
  suggestProducts,
  getAddOns,
  getProductById,
  getRelatedProducts,
  updateProduct,
  deleteProduct,
  getInventory,
  getFeaturedProducts,
  exportProductsCsv,
  adjustInventory,
  // shared with the product-FAQ controller so both apply the same visibility rule
  isAdminRequest,
  isProductHidden
};
