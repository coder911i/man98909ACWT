const { ContactSubmission } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const transporter = require('../config/mailer');
const config = require('../config/env');

// Mirrors the <select> options on the frontend Contact form so a garbage
// value can't be stored, without hard-coupling to the e-commerce Category
// table (this is just the customer's stated interest, not a real relation).
const VALID_CATEGORIES = [
  'Rudrakshas',
  'Shivling',
  'Shankh & Sea Shells',
  'Shaligram',
  'Gemstones',
  'Crystals & Healing Stones',
  'Vastu Shashtra Products',
  'Pooja Essentials',
  'Tulsi, Chandan & Other Wood Products'
];

const notifyAdminOfContactSubmission = async (submission) => {
  if (!transporter) return;
  try {
    await transporter.sendMail({
      from: config.SMTP_FROM,
      to: config.ADMIN_EMAIL,
      subject: `[Contact Form] New message from ${submission.name}`,
      html: `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;">
          <h2>New Contact Form Submission</h2>
          <p><strong>Name:</strong> ${submission.name}</p>
          ${submission.age ? `<p><strong>Age:</strong> ${submission.age}</p>` : ''}
          <p><strong>Phone:</strong> ${submission.phone}</p>
          <p><strong>Email:</strong> ${submission.email}</p>
          ${submission.category ? `<p><strong>Category:</strong> ${submission.category}</p>` : ''}
          <p><strong>Message:</strong></p>
          <p>${submission.message}</p>
        </div>
      `
    });
  } catch (error) {
    console.error('[Contact Controller]: Failed to email admin about new submission:', error.message);
  }
};

/**
 * Submit the public "Contact Us" form (Public)
 */
const submitContactForm = async (req, res, next) => {
  try {
    const { name, age, phone, email, category, message } = req.body;

    if (!name || !name.trim()) {
      return errorResponse(res, 'Name is required', 400);
    }
    if (!phone || !phone.trim()) {
      return errorResponse(res, 'Phone number is required', 400);
    }
    if (!email || !email.trim()) {
      return errorResponse(res, 'Email address is required', 400);
    }
    if (!message || !message.trim()) {
      return errorResponse(res, 'Message is required', 400);
    }

    let parsedAge;
    if (age !== undefined && age !== null && age !== '') {
      parsedAge = Number(age);
      if (!Number.isInteger(parsedAge) || parsedAge <= 0) {
        return errorResponse(res, 'Age must be a positive whole number', 400);
      }
    }

    if (category && !VALID_CATEGORIES.includes(category)) {
      return errorResponse(res, `Invalid category. Allowed values: ${VALID_CATEGORIES.join(', ')}`, 400);
    }

    const submission = await ContactSubmission.create({
      data: {
        name: name.trim(),
        age: parsedAge,
        phone: phone.trim(),
        email: email.trim(),
        category: category || null,
        message: message.trim()
      }
    });

    // Fire-and-forget — the visitor shouldn't wait on an SMTP round-trip to
    // see their message was received.
    notifyAdminOfContactSubmission(submission);

    return successResponse(res, 'Your message has been submitted successfully', submission, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * List all contact form submissions, newest first, paginated (Admin Only)
 */
const getAllContactSubmissions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const [submissions, total] = await Promise.all([
      ContactSubmission.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit
      }),
      ContactSubmission.count()
    ]);

    return successResponse(res, 'Contact submissions retrieved successfully', {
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
  submitContactForm,
  getAllContactSubmissions
};
