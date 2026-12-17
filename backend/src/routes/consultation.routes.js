const express = require('express');
const router = express.Router();
const multer = require('multer');
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { contactLimiter } = require('../middleware/rateLimit');
const controller = require('../controllers/consultation.controller');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
    }
  }
});

// Public: browse services, consultants and free slots
router.get('/services', controller.listServices);
router.get('/services/:slug', controller.getService);
router.get('/consultants/:id/slots', controller.getConsultantSlots);

// Public (guests allowed): start a booking, read a booking by its unguessable id
// Each booking holds a slot for 15 minutes, so bound per-IP creation.
router.post('/bookings', contactLimiter, optionalAuth, controller.createBooking);
// The customer's own history. Must be declared before '/bookings/:id', or the
// literal "my" would be read as a booking id.
router.get('/bookings/my', protect, controller.listMyBookings);
router.get('/bookings/:id', controller.getBooking);
// PRD H7.8: feedback once the session is completed. Signed-in only — a rating
// needs someone to attribute it to.
router.post('/bookings/:id/feedback', protect, controller.submitBookingFeedback);

// PRD H7.9 - a consultation the catalogue does not list.
const requestCtl = require('../controllers/consultationRequest.controller');
router.post('/requests', contactLimiter, requestCtl.submitRequest);
router.get('/requests/admin', protect, restrictTo('ADMIN', 'SUPPORT'), requestCtl.listRequests);
router.patch('/requests/admin/:id', protect, restrictTo('ADMIN'), requestCtl.respondToRequest);

// Admin
router.get('/admin/consultants', protect, restrictTo('ADMIN'), controller.adminListConsultants);
router.post('/admin/consultants', protect, restrictTo('ADMIN'), upload.single('photo'), controller.adminCreateConsultant);
router.put('/admin/consultants/:id', protect, restrictTo('ADMIN'), upload.single('photo'), controller.adminUpdateConsultant);
router.delete('/admin/consultants/:id', protect, restrictTo('ADMIN'), controller.adminDeleteConsultant);

router.get('/admin/services', protect, restrictTo('ADMIN'), controller.adminListServices);
router.post('/admin/services', protect, restrictTo('ADMIN'), upload.single('image'), controller.adminCreateService);
router.put('/admin/services/:id', protect, restrictTo('ADMIN'), upload.single('image'), controller.adminUpdateService);
router.delete('/admin/services/:id', protect, restrictTo('ADMIN'), controller.adminDeleteService);

// Report as CSV. Declared before the plain list so the literal 'export' is never
// read as a booking id.
router.get('/admin/bookings/export', protect, restrictTo('ADMIN'), controller.exportBookingsCsv);

// PRD H9.4: support can see and reschedule a booking, but cannot edit the
// consultant roster or the service catalogue - that stays with an admin.
router.get('/admin/bookings', protect, restrictTo('ADMIN', 'SUPPORT'), controller.adminListBookings);
router.patch('/admin/bookings/:id', protect, restrictTo('ADMIN', 'SUPPORT'), controller.adminUpdateBooking);

module.exports = router;
