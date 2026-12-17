const { prisma, ProductOptionGroup, Product } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

const VALID_SELECTION_TYPES = ['single', 'multiple'];

const normalizeChoices = (choices) => {
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }

  return choices.map((choice, index) => {
    // PRD H6.5: a variant can be a sellable thing in its own right. All three are
    // optional, so an option that only nudges the parent price keeps working
    // exactly as before.
    const sku = choice?.sku === undefined || choice.sku === null
      ? null
      : String(choice.sku).trim().slice(0, 60) || null;

    const price = choice?.price === undefined || choice.price === null || choice.price === ''
      ? null
      : Number(choice.price);

    const stockQuantity =
      choice?.stockQuantity === undefined || choice.stockQuantity === null || choice.stockQuantity === ''
        ? null
        : Number(choice.stockQuantity);

    return {
      label: choice?.label,
      priceDelta: choice?.priceDelta !== undefined ? Number(choice.priceDelta) : 0,
      imageUrl: choice?.imageUrl || null,
      displayOrder: choice?.displayOrder !== undefined ? Number(choice.displayOrder) : index,
      sku,
      price: price === null || Number.isFinite(price) ? price : null,
      stockQuantity:
        stockQuantity === null || (Number.isInteger(stockQuantity) && stockQuantity >= 0)
          ? stockQuantity
          : null
    };
  });
};

const MAX_NAME = 100;
const MAX_PATH = 150;

/**
 * The optional "show only when" condition of a group: it applies only when the choice
 * selected in the group named `showWhenGroup` is `showWhenPath` or sits under it.
 * Returns { provided:false } when the body does not mention it, { error } when invalid,
 * otherwise { provided:true, value:{ showWhenGroup, showWhenPath } } (both null clears it).
 */
const normalizeCondition = (body, ownName) => {
  if (body.showWhenGroup === undefined && body.showWhenPath === undefined) return { provided: false };

  const group = String(body.showWhenGroup ?? '').trim();
  const path = String(body.showWhenPath ?? '').trim();
  if (!group && !path) return { provided: true, value: { showWhenGroup: null, showWhenPath: null } };
  if (!group || !path) return { error: 'showWhenGroup and showWhenPath must be given together' };
  if (group.length > MAX_NAME || path.length > MAX_PATH) {
    return { error: `showWhenGroup can be at most ${MAX_NAME} characters and showWhenPath at most ${MAX_PATH}` };
  }
  if (ownName && group.toLowerCase() === String(ownName).trim().toLowerCase()) {
    return { error: 'A group cannot depend on itself' };
  }
  return { provided: true, value: { showWhenGroup: group, showWhenPath: path } };
};

/**
 * Create an option group (with its choices) for a product (Admin Only)
 */
const createOptionGroup = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { name, selectionType = 'single', isRequired = false, displayOrder = 0, choices } = req.body;

    if (!name) {
      return errorResponse(res, 'Please provide an option group name', 400);
    }

    if (!VALID_SELECTION_TYPES.includes(selectionType)) {
      return errorResponse(res, `selectionType must be one of: ${VALID_SELECTION_TYPES.join(', ')}`, 400);
    }

    const product = await Product.findUnique({ where: { id: productId } });
    if (!product) {
      return errorResponse(res, `Product with ID ${productId} not found`, 404);
    }

    const normalizedChoices = normalizeChoices(choices);
    if (!normalizedChoices) {
      return errorResponse(res, 'Please provide at least one choice: { label, priceDelta }', 400);
    }
    if (normalizedChoices.some((choice) => !choice.label)) {
      return errorResponse(res, 'Every choice requires a label', 400);
    }
    if (normalizedChoices.some((choice) => !Number.isFinite(choice.priceDelta))) {
      return errorResponse(res, 'Every choice priceDelta must be a number', 400);
    }

    const condition = normalizeCondition(req.body, name);
    if (condition.error) return errorResponse(res, condition.error, 400);

    const group = await ProductOptionGroup.create({
      data: {
        productId,
        name,
        selectionType,
        isRequired: isRequired === true || isRequired === 'true',
        displayOrder: Number(displayOrder),
        ...(condition.provided ? condition.value : {}),
        choices: {
          create: normalizedChoices
        }
      },
      include: { choices: { orderBy: { displayOrder: 'asc' } } }
    });

    return successResponse(res, 'Option group created successfully', group, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all option groups (with choices) for a product (Public)
 */
const getOptionGroups = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const groups = await ProductOptionGroup.findMany({
      where: { productId },
      orderBy: { displayOrder: 'asc' },
      include: { choices: { orderBy: { displayOrder: 'asc' } } }
    });

    return successResponse(res, 'Option groups retrieved successfully', groups);
  } catch (error) {
    next(error);
  }
};

/**
 * Update an option group's fields and fully replace its choices (Admin Only)
 */
const updateOptionGroup = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { name, selectionType, isRequired, displayOrder, choices } = req.body;

    const existingGroup = await ProductOptionGroup.findUnique({ where: { id: groupId } });
    if (!existingGroup) {
      return errorResponse(res, 'Option group not found', 404);
    }

    if (selectionType !== undefined && !VALID_SELECTION_TYPES.includes(selectionType)) {
      return errorResponse(res, `selectionType must be one of: ${VALID_SELECTION_TYPES.join(', ')}`, 400);
    }

    const normalizedChoices = choices !== undefined ? normalizeChoices(choices) : null;
    if (choices !== undefined && !normalizedChoices) {
      return errorResponse(res, 'Please provide at least one choice: { label, priceDelta }', 400);
    }
    if (normalizedChoices && normalizedChoices.some((choice) => !choice.label)) {
      return errorResponse(res, 'Every choice requires a label', 400);
    }
    if (normalizedChoices && normalizedChoices.some((choice) => !Number.isFinite(choice.priceDelta))) {
      return errorResponse(res, 'Every choice priceDelta must be a number', 400);
    }

    const condition = normalizeCondition(req.body, name !== undefined ? name : existingGroup.name);
    if (condition.error) return errorResponse(res, condition.error, 400);

    const updatedGroup = await prisma.$transaction(async (tx) => {
      await tx.productOptionGroup.update({
        where: { id: groupId },
        data: {
          name: name !== undefined ? name : undefined,
          selectionType: selectionType !== undefined ? selectionType : undefined,
          isRequired: isRequired !== undefined ? (isRequired === true || isRequired === 'true') : undefined,
          displayOrder: displayOrder !== undefined ? Number(displayOrder) : undefined,
          ...(condition.provided ? condition.value : {})
        }
      });

      if (normalizedChoices) {
        await tx.productOptionChoice.deleteMany({ where: { groupId } });
        await tx.productOptionChoice.createMany({
          data: normalizedChoices.map((choice) => ({ ...choice, groupId }))
        });
      }

      return tx.productOptionGroup.findUnique({
        where: { id: groupId },
        include: { choices: { orderBy: { displayOrder: 'asc' } } }
      });
    });

    return successResponse(res, 'Option group updated successfully', updatedGroup);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete an option group (and its choices, via cascade) (Admin Only)
 */
const deleteOptionGroup = async (req, res, next) => {
  try {
    const { groupId } = req.params;

    const existingGroup = await ProductOptionGroup.findUnique({ where: { id: groupId } });
    if (!existingGroup) {
      return errorResponse(res, 'Option group not found', 404);
    }

    await ProductOptionGroup.delete({ where: { id: groupId } });

    return successResponse(res, 'Option group deleted successfully', null);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOptionGroup,
  getOptionGroups,
  updateOptionGroup,
  deleteOptionGroup
};
