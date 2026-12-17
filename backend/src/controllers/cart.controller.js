const { successResponse, errorResponse } = require('../utils/response');
const cartService = require('../services/cart.service');

/**
 * POST /cart/merge
 *
 * Body: { items: [{ productId, choiceIds?: string[], quantity?: number }] }
 *
 * Called once, right after sign-in, with whatever the guest had in localStorage.
 * Returns what was capped or dropped so the UI can tell the customer instead of
 * quietly changing their cart.
 */
const mergeCart = async (req, res, next) => {
  try {
    const items = req.body && req.body.items;
    if (items !== undefined && !Array.isArray(items)) {
      return errorResponse(res, 'items must be an array', 400);
    }

    const result = await cartService.mergeGuestCart(req.user.id, items || []);
    return successResponse(res, 'Cart merged', result);
  } catch (error) {
    return next(error);
  }
};

/** GET /cart — the signed-in customer's cart. */
const getCart = async (req, res, next) => {
  try {
    const result = await cartService.getCart(req.user.id);
    return successResponse(res, 'Cart', result);
  } catch (error) {
    return next(error);
  }
};

/** PUT /cart — replace the account cart with the posted lines. */
const replaceCart = async (req, res, next) => {
  try {
    const items = req.body && req.body.items;
    if (!Array.isArray(items)) {
      return errorResponse(res, 'items must be an array', 400);
    }

    const result = await cartService.replaceCart(req.user.id, items);
    return successResponse(res, 'Cart saved', result);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /cart/viewed (signed in)
 *
 * PRD H10.3. Records that the cart page was opened, which is the only way to know
 * a cart was looked at and left. Best-effort: a failure here must never block the
 * customer from seeing their cart.
 */
const markCartViewed = async (req, res, next) => {
  try {
    const cartService = require('../services/cart.service');
    await cartService.markViewed(req.user.id);
    return successResponse(res, 'Cart view recorded', { recorded: true });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  markCartViewed, mergeCart, getCart, replaceCart };
