const { Review, Product, OrderItem } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

const REVIEWER_SELECT = {
  id: true,
  rating: true,
  comment: true,
  // PRD H1.8: the badge has to reach the shopper, so it travels with the review.
  isVerifiedPurchase: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: { name: true }
  }
};

/**
 * Create a review for a product (Authenticated users only).
 * One review per user per product — enforced by the unique index on
 * [productId, userId], checked here first for a clean error message.
 */
const createReview = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { rating, comment } = req.body;

    const parsedRating = parseInt(rating, 10);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return errorResponse(res, 'Rating must be an integer between 1 and 5', 400);
    }

    if (!comment || !comment.trim()) {
      return errorResponse(res, 'Please provide a review message', 400);
    }

    const product = await Product.findUnique({ where: { id: productId } });
    if (!product) {
      return errorResponse(res, 'Product not found', 404);
    }

    const existingReview = await Review.findUnique({
      where: { productId_userId: { productId, userId: req.user.id } }
    });
    if (existingReview) {
      return errorResponse(res, 'You have already reviewed this product', 400);
    }

    // PRD H1.8: the badge is evidence, so the server decides it. A completed
    // order for this product by this reviewer is the only thing that earns it -
    // never a field the reviewer can set.
    const completedPurchase = await OrderItem.findFirst({
      where: {
        productId,
        order: { userId: req.user.id, status: 'delivered' }
      },
      select: { id: true }
    });

    const review = await Review.create({
      data: {
        productId,
        userId: req.user.id,
        rating: parsedRating,
        comment: comment.trim(),
        isVerifiedPurchase: Boolean(completedPurchase)
      },
      select: REVIEWER_SELECT
    });

    return successResponse(res, 'Review submitted successfully', review, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * List reviews for a product (Public). Only exposes what a shopper should
 * see — rating, message, reviewer name — never the reviewer's user id,
 * email, etc.
 */
const getProductReviews = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const [reviews, total, aggregate] = await Promise.all([
      Review.findMany({
        where: { productId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit,
        select: REVIEWER_SELECT
      }),
      Review.count({ where: { productId } }),
      Review.aggregate({
        where: { productId },
        _avg: { rating: true }
      })
    ]);

    return successResponse(res, 'Reviews retrieved successfully', {
      reviews,
      summary: {
        averageRating: aggregate._avg.rating || 0,
        totalReviews: total
      },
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
 * Get the logged-in user's own review for a product, if any (Authenticated).
 * Lets the frontend show "edit your review" instead of the submission form.
 */
const getMyReview = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const review = await Review.findUnique({
      where: { productId_userId: { productId, userId: req.user.id } },
      select: REVIEWER_SELECT
    });

    return successResponse(res, 'Review retrieved successfully', review);
  } catch (error) {
    next(error);
  }
};

/**
 * Update own review (Authenticated — owner only).
 */
const updateReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;

    const review = await Review.findUnique({ where: { id } });
    if (!review) {
      return errorResponse(res, 'Review not found', 404);
    }

    if (review.userId !== req.user.id) {
      return errorResponse(res, 'You can only edit your own review', 403);
    }

    const data = {};

    if (rating !== undefined) {
      const parsedRating = parseInt(rating, 10);
      if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return errorResponse(res, 'Rating must be an integer between 1 and 5', 400);
      }
      data.rating = parsedRating;
    }

    if (comment !== undefined) {
      if (!comment.trim()) {
        return errorResponse(res, 'Review message cannot be empty', 400);
      }
      data.comment = comment.trim();
    }

    const updatedReview = await Review.update({
      where: { id },
      data,
      select: REVIEWER_SELECT
    });

    return successResponse(res, 'Review updated successfully', updatedReview);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a review (Authenticated — owner or Admin).
 */
const deleteReview = async (req, res, next) => {
  try {
    const { id } = req.params;

    const review = await Review.findUnique({ where: { id } });
    if (!review) {
      return errorResponse(res, 'Review not found', 404);
    }

    if (review.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return errorResponse(res, 'You can only delete your own review', 403);
    }

    await Review.delete({ where: { id } });

    return successResponse(res, 'Review deleted successfully', {});
  } catch (error) {
    next(error);
  }
};

/**
 * List all reviews across products, with product/reviewer context (Admin Only).
 */
const getAllReviews = async (req, res, next) => {
  try {
    const { productId, rating, search, page = 1, limit = 10 } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const where = {};
    if (productId) where.productId = productId;
    if (rating) {
      const parsedRating = parseInt(rating, 10);
      if (!Number.isNaN(parsedRating)) where.rating = parsedRating;
    }
    if (search) {
      where.comment = { contains: search };
    }

    const [reviews, total] = await Promise.all([
      Review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit,
        include: {
          product: { select: { id: true, name: true, slug: true } },
          user: { select: { id: true, name: true, email: true } }
        }
      }),
      Review.count({ where })
    ]);

    return successResponse(res, 'Reviews retrieved successfully', {
      reviews,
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
 * GET /reviews/latest (public)
 *
 * The most recent reviews across products, for the homepage. Only the author's
 * first name is exposed — a public page has no business publishing a customer's
 * full name or email.
 */
const getLatestReviews = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 24);

    const reviews = await Review.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        product: { select: { name: true, slug: true } },
        user: { select: { name: true } }
      }
    });

    // Trim the author to a first name before it leaves the server.
    const items = reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      product: review.product,
      authorName: review.user && review.user.name ? String(review.user.name).trim().split(/\s+/)[0] : 'Customer'
    }));

    return successResponse(res, 'Latest reviews retrieved successfully', { items });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createReview,
  getProductReviews,
  getMyReview,
  updateReview,
  deleteReview,
  getAllReviews,
  getLatestReviews
};
