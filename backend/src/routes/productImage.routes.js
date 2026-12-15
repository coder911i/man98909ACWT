const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams gives access to :productId
const multer = require('multer');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const {
  uploadImages,
  getImages,
  setPrimary,
  reorderImages,
  deleteImage
} = require('../controllers/productImage.controller');

/**
 * Multer — store in memory so sharp can process the buffer
 * Limit: 10 MB per file, max 10 files per request
 * Accepted MIME types: jpeg, png, webp
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
    }
  }
});

// Upload images (Admin only) — field name "images", up to 10 files
router.post(
  '/',
  protect,
  restrictTo('ADMIN'),
  upload.array('images', 10),
  uploadImages
);

// List images (Public)
router.get('/', getImages);

// Set primary image (Admin only)
router.patch(
  '/:imageId/primary',
  protect,
  restrictTo('ADMIN'),
  setPrimary
);

// Reorder images (Admin only)
router.patch(
  '/reorder',
  protect,
  restrictTo('ADMIN'),
  reorderImages
);

// Delete an image (Admin only)
router.delete(
  '/:imageId',
  protect,
  restrictTo('ADMIN'),
  deleteImage
);

module.exports = router;
