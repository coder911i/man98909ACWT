const { WishlistItem, Product } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

// Only the fields a wishlist card renders — never the whole product row, which
// would drag descriptions and every image variant into a list response.
const PRODUCT_CARD = {
  id: true,
  name: true,
  slug: true,
  price: true,
  mrp: true,
  stockQuantity: true,
  status: true,
  images: { select: { id: true, url: true, isPrimary: true }, take: 1 }
};

const userIdOf = (req) => req.user && req.user.id;

/** Saved products for the signed-in customer, newest first. */
const listWishlist = async (req, res, next) => {
  try {
    const items = await WishlistItem.findMany({
      where: { userId: userIdOf(req) },
      orderBy: { createdAt: 'desc' },
      include: { product: { select: PRODUCT_CARD } }
    });

    // A product deleted after being saved leaves an orphan row only until the
    // next cascade; filter defensively so the UI never gets a null card.
    const cleaned = items.filter((item) => item.product).map((item) => ({
      id: item.id,
      productId: item.productId,
      createdAt: item.createdAt,
      product: item.product
    }));

    return successResponse(res, 'Wishlist retrieved successfully', cleaned);
  } catch (err) {
    return next(err);
  }
};

/** Just the product ids — the product page only needs to know "is this saved". */
const listWishlistIds = async (req, res, next) => {
  try {
    const items = await WishlistItem.findMany({
      where: { userId: userIdOf(req) },
      select: { productId: true }
    });
    return successResponse(res, 'Wishlist ids retrieved successfully', items.map((i) => i.productId));
  } catch (err) {
    return next(err);
  }
};

/**
 * Add to wishlist. Idempotent: pressing the heart twice must not create a
 * second row or fail the request — the unique (userId, productId) pair is the
 * real guard, this just returns the existing state.
 */
const addToWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!productId) return errorResponse(res, 'Product id is required', 400);

    const product = await Product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) return errorResponse(res, 'Product not found', 404);

    const existing = await WishlistItem.findFirst({ where: { userId: userIdOf(req), productId } });
    if (existing) {
      return successResponse(res, 'Already in your wishlist', { saved: true, id: existing.id });
    }

    const created = await WishlistItem.create({ data: { userId: userIdOf(req), productId } });
    return successResponse(res, 'Added to wishlist', { saved: true, id: created.id }, 201);
  } catch (err) {
    if (err && err.code === 'P2002') {
      return successResponse(res, 'Already in your wishlist', { saved: true });
    }
    return next(err);
  }
};

/** Remove. Missing rows are treated as success so a double-tap stays quiet. */
const removeFromWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const existing = await WishlistItem.findFirst({ where: { userId: userIdOf(req), productId } });
    if (!existing) return successResponse(res, 'Not in your wishlist', { saved: false });

    await WishlistItem.delete({ where: { id: existing.id } });
    return successResponse(res, 'Removed from wishlist', { saved: false });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listWishlist,
  listWishlistIds,
  addToWishlist,
  removeFromWishlist
};
