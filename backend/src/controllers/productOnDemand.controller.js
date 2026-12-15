const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const { ProductOnDemandSubmission } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const transporter = require('../config/mailer');
const config = require('../config/env');

const UPLOADS_ROOT = path.join(config.UPLOADS_DIR, 'product-on-demand');

const notifyAdminOfPODSubmission = async (submission) => {
  if (!transporter) return;
  try {
    await transporter.sendMail({
      from: config.SMTP_FROM,
      to: config.ADMIN_EMAIL,
      subject: `[Product On Demand] New Request ${submission.ref} from ${submission.fullName}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;">
          <h2>New Product On Demand Request (${submission.ref})</h2>
          <p><strong>Full Name:</strong> ${submission.fullName}</p>
          <p><strong>Phone / WhatsApp:</strong> ${submission.phone}</p>
          <p><strong>Email:</strong> ${submission.email || 'N/A'}</p>
          <p><strong>Product Category:</strong> ${submission.category}</p>
          <p><strong>Metal/String Preference:</strong> ${submission.metalPreference || 'N/A'}</p>
          <p><strong>Budget Range:</strong> ${submission.budget || 'N/A'}</p>
          <p><strong>Date of Birth:</strong> ${submission.dob || 'N/A'}</p>
          <p><strong>Zodiac / Rashi:</strong> ${submission.rashi || 'N/A'}</p>
          <p><strong>Requirements:</strong></p>
          <p>${submission.description || 'N/A'}</p>
          ${submission.imageUrl ? `<p><strong>Uploaded Image:</strong> <br/><img src="${submission.imageUrl}" width="250"/></p>` : ''}
        </div>
      `
    });
  } catch (error) {
    console.error('[ProductOnDemand Controller]: Admin email notification failed:', error.message);
  }
};

/**
 * Submit Product On Demand Form (Public)
 */
const submitProductOnDemandForm = async (req, res, next) => {
  try {
    const {
      fullName,
      phone,
      email,
      category,
      metalPreference,
      budget,
      dob,
      rashi,
      description
    } = req.body;

    if (!fullName || !fullName.trim()) {
      return errorResponse(res, 'Full Name is required', 400);
    }
    if (!phone || !phone.trim()) {
      return errorResponse(res, 'Phone number is required', 400);
    }
    if (!category || !category.trim()) {
      return errorResponse(res, 'Product Category is required', 400);
    }

    let imageUrl = null;
    if (req.file) {
      const fileUuid = uuidv4();
      fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
      const filename = `${fileUuid}.webp`;
      const fullDiskPath = path.join(UPLOADS_ROOT, filename);

      await sharp(req.file.buffer)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toFile(fullDiskPath);

      const cdn = config.CDN_URL ? config.CDN_URL.replace(/\/$/, '') : '';
      imageUrl = `${cdn}/uploads/product-on-demand/${filename}`;
    }

    const randomRef = 'POD-' + Math.floor(100000 + Math.random() * 900000);

    const submission = await ProductOnDemandSubmission.create({
      data: {
        ref: randomRef,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email ? email.trim() : null,
        category: category.trim(),
        metalPreference: metalPreference ? metalPreference.trim() : null,
        budget: budget ? budget.trim() : null,
        dob: dob ? dob.trim() : null,
        rashi: rashi ? rashi.trim() : null,
        description: description ? description.trim() : null,
        imageUrl: imageUrl,
        status: 'pending'
      }
    });

    notifyAdminOfPODSubmission(submission);

    return successResponse(res, 'Product On Demand request submitted successfully', submission, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get All Product On Demand Submissions (Admin Only)
 */
const getAllProductOnDemandSubmissions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search = '', category = '', status = '' } = req.query;
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const where = {};
    if (search && search.trim()) {
      const query = search.trim();
      where.OR = [
        { fullName: { contains: query } },
        { phone: { contains: query } },
        { email: { contains: query } },
        { ref: { contains: query } },
        { category: { contains: query } }
      ];
    }

    if (category && category.trim()) {
      where.category = category.trim();
    }

    if (status && status.trim()) {
      where.status = status.trim();
    }

    const [submissions, total] = await Promise.all([
      ProductOnDemandSubmission.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit
      }),
      ProductOnDemandSubmission.count({ where })
    ]);

    return successResponse(res, 'Product On Demand submissions retrieved successfully', {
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

/**
 * Update Submission Status (Admin Only)
 */
const updateProductOnDemandStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return errorResponse(res, 'Status is required', 400);
    }

    const submission = await ProductOnDemandSubmission.findUnique({ where: { id } });
    if (!submission) {
      return errorResponse(res, 'Submission not found', 404);
    }

    const updated = await ProductOnDemandSubmission.update({
      where: { id },
      data: { status }
    });

    return successResponse(res, 'Status updated successfully', updated);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete Submission (Admin Only)
 */
const deleteProductOnDemandSubmission = async (req, res, next) => {
  try {
    const { id } = req.params;

    const submission = await ProductOnDemandSubmission.findUnique({ where: { id } });
    if (!submission) {
      return errorResponse(res, 'Submission not found', 404);
    }

    await ProductOnDemandSubmission.delete({ where: { id } });

    return successResponse(res, 'Submission deleted successfully', { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitProductOnDemandForm,
  getAllProductOnDemandSubmissions,
  updateProductOnDemandStatus,
  deleteProductOnDemandSubmission
};
