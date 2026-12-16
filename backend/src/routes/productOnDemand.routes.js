const express = require('express');
const router = express.Router();
const multer = require('multer');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  submitProductOnDemandForm,
  getAllProductOnDemandSubmissions,
  updateProductOnDemandStatus,
  deleteProductOnDemandSubmission,
  quoteSubmission, decideOnQuote, setProductionNotes
} = require('../controllers/productOnDemand.controller');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB limit
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
    }
  }
});

// Submit form (Public) - optional single image upload field named "image"
router.post('/', upload.single('image'), submitProductOnDemandForm);

// Admin endpoints
router.get('/', protect, restrictTo('ADMIN'), getAllProductOnDemandSubmissions);
router.patch('/:id/status', protect, restrictTo('ADMIN'), updateProductOnDemandStatus);
router.delete('/:id', protect, restrictTo('ADMIN'), deleteProductOnDemandSubmission);

// PRD H2: the quote and approval flow.
router.post('/admin/:id/quote', protect, restrictTo('ADMIN'), quoteSubmission);
router.put('/admin/:id/production-notes', protect, restrictTo('ADMIN'), setProductionNotes);
// The customer answers the quote. Signed-in, so the answer is attributable.
router.post('/:id/decision', protect, decideOnQuote);

module.exports = router;
