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

module.exports = { mergeCart, getCart, replaceCart };
