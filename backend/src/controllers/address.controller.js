const { Address } = require('../models');
const { lookupPincode } = require('../services/pincode.service');
const { successResponse, errorResponse } = require('../utils/response');

// Optional text parts of an address: trimmed, capped, empty -> null.
const optionalText = (value, max) => {
  if (value === undefined) return undefined; // not sent: leave as it is
  const text = String(value ?? '').trim().slice(0, max);
  return text || null;
};

/**
 * Create a new address (Registered User or Guest)
 */
const createAddress = async (req, res, next) => {
  try {
    const { fullName, phone, line1, line2, landmark, city, state, pincode, isDefault } = req.body;

    if (!fullName || !phone || !line1 || !city || !state || !pincode) {
      return errorResponse(res, 'Please provide all required address fields: fullName, phone, line1, city, state, pincode', 400);
    }

    // PIN must exist. If the lookup service itself is down we let it through.
    const pin = await lookupPincode(pincode);
    if (pin.status === 'invalid') {
      return errorResponse(res, 'This PIN code does not look right. Please check it.', 400);
    }

    // Check if user is logged in
    const userId = req.user ? req.user.id : null;
    const defaultAddress = isDefault === true || isDefault === 'true';

    // If setting as default, unset other defaults for this user
    if (userId && defaultAddress) {
      await Address.updateMany({
        where: { userId },
        data: { isDefault: false }
      });
    }

    const newAddress = await Address.create({
      data: {
        userId,
        fullName,
        phone,
        line1,
        line2: optionalText(line2, 255) ?? null,
        landmark: optionalText(landmark, 150) ?? null,
        city,
        state,
        pincode,
        isDefault: defaultAddress
      }
    });

    return successResponse(res, 'Address created successfully', newAddress, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all addresses of the logged-in user
 */
const getAddresses = async (req, res, next) => {
  try {
    if (!req.user) {
      return errorResponse(res, 'Authentication required to view addresses', 401);
    }

    const addresses = await Address.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });

    return successResponse(res, 'Addresses retrieved successfully', addresses);
  } catch (error) {
    next(error);
  }
};

/**
 * Get details of a specific address
 */
const getAddressById = async (req, res, next) => {
  try {
    const { uuid } = req.params;

    if (!uuid) {
      return errorResponse(res, 'Address identifier is required', 400);
    }

    const address = await Address.findUnique({
      where: { uuid }
    });

    if (!address) {
      return errorResponse(res, 'Address not found', 404);
    }

    // Verify ownership: if linked to a user, make sure current user owns it
    if (address.userId) {
      if (!req.user || req.user.id !== address.userId) {
        return errorResponse(res, 'Forbidden: You do not own this address', 403);
      }
    }

    return successResponse(res, 'Address retrieved successfully', address);
  } catch (error) {
    next(error);
  }
};

/**
 * Update an existing address
 */
const updateAddress = async (req, res, next) => {
  try {
    const { uuid } = req.params;
    const { fullName, phone, line1, line2, landmark, city, state, pincode, isDefault } = req.body;

    if (!uuid) {
      return errorResponse(res, 'Address identifier is required', 400);
    }

    const address = await Address.findUnique({
      where: { uuid }
    });

    if (!address) {
      return errorResponse(res, 'Address not found', 404);
    }

    // Verify ownership: if linked to a user, make sure current user owns it
    if (address.userId) {
      if (!req.user || req.user.id !== address.userId) {
        return errorResponse(res, 'Forbidden: You do not own this address', 403);
      }
    }

    const defaultAddress = isDefault === true || isDefault === 'true';

    // If changing isDefault to true and user is logged in, unset all other defaults
    if (address.userId && defaultAddress) {
      await Address.updateMany({
        where: { userId: address.userId },
        data: { isDefault: false }
      });
    }

    const updatedAddress = await Address.update({
      where: { uuid },
      data: {
        fullName: fullName || undefined,
        phone: phone || undefined,
        line1: line1 || undefined,
        line2: optionalText(line2, 255),
        landmark: optionalText(landmark, 150),
        city: city || undefined,
        state: state || undefined,
        pincode: pincode || undefined,
        isDefault: isDefault !== undefined ? defaultAddress : undefined
      }
    });

    return successResponse(res, 'Address updated successfully', updatedAddress);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete an address
 */
const deleteAddress = async (req, res, next) => {
  try {
    const { uuid } = req.params;

    if (!uuid) {
      return errorResponse(res, 'Address identifier is required', 400);
    }

    const address = await Address.findUnique({
      where: { uuid }
    });

    if (!address) {
      return errorResponse(res, 'Address not found', 404);
    }

    // Verify ownership: if linked to a user, make sure current user owns it
    if (address.userId) {
      if (!req.user || req.user.id !== address.userId) {
        return errorResponse(res, 'Forbidden: You do not own this address', 403);
      }
    }

    await Address.delete({
      where: { uuid }
    });

    return successResponse(res, 'Address deleted successfully', null);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createAddress,
  getAddresses,
  getAddressById,
  updateAddress,
  deleteAddress
};
