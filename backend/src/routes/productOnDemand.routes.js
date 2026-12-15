const express = require('express');
const router = express.Router();
const multer = require('multer');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  submitProductOnDemandForm,
  getAllProductOnDemandSubmissions,
  updateProductOnDemandStatus,
  deleteProductOnDemandSubmission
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

module.exports = router;
