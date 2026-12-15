const { VaidikVidhyaSubmission } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Submit Vaidik Vidhya birth/delivery details for astrological alignment
 * (Public)
 */
const submitVaidikVidhyaForm = async (req, res, next) => {
  try {
    const {
      fullName,
      dateOfBirth,
      timeOfBirth,
      placeOfBirth,
      deliveryAddress,
      pincode,
      mobileNumber
    } = req.body;

    if (!fullName || !fullName.trim()) {
      return errorResponse(res, 'Full name is required', 400);
    }
    if (!dateOfBirth) {
      return errorResponse(res, 'Date of birth is required', 400);
    }
    if (!timeOfBirth || !timeOfBirth.trim()) {
      return errorResponse(res, 'Time of birth is required', 400);
    }
    if (!placeOfBirth || !placeOfBirth.trim()) {
      return errorResponse(res, 'Place of birth is required', 400);
    }
    if (!deliveryAddress || !deliveryAddress.trim()) {
      return errorResponse(res, 'Delivery address is required', 400);
    }
    if (!pincode || !pincode.trim()) {
      return errorResponse(res, 'PIN code is required', 400);
    }
    if (!mobileNumber || !mobileNumber.trim()) {
      return errorResponse(res, 'Mobile number is required', 400);
    }

    const parsedDob = new Date(dateOfBirth);
    if (Number.isNaN(parsedDob.getTime())) {
      return errorResponse(res, 'Date of birth must be a valid date', 400);
    }

    const submission = await VaidikVidhyaSubmission.create({
      data: {
        fullName: fullName.trim(),
        dateOfBirth: parsedDob,
        timeOfBirth: timeOfBirth.trim(),
        placeOfBirth: placeOfBirth.trim(),
        deliveryAddress: deliveryAddress.trim(),
        pincode: pincode.trim(),
        mobileNumber: mobileNumber.trim()
      }
    });

    return successResponse(res, 'Your details have been submitted successfully', submission, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * List all Vaidik Vidhya submissions, newest first, paginated (Admin Only)
 */
const getVaidikVidhyaSubmissions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const [submissions, total] = await Promise.all([
      VaidikVidhyaSubmission.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit
      }),
      VaidikVidhyaSubmission.count()
    ]);

    return successResponse(res, 'Vaidik Vidhya submissions retrieved successfully', {
      submissions,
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

module.exports = {
  submitVaidikVidhyaForm,
  getVaidikVidhyaSubmissions
};
