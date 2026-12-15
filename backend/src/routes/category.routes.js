const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/category.controller');
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const multer = require('multer');

// Subcategory image: held in memory so sharp can process it (5 MB, JPEG/PNG/WebP)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
    }
  }
});

// Create category (Admin only)
router.post('/', protect, restrictTo('ADMIN'), categoryController.createCategory);

// Create subcategory (Admin only) — optional multipart "image" field
router.post(
  '/:parentId/subcategories',
  protect,
  restrictTo('ADMIN'),
  upload.single('image'),
  categoryController.createSubcategory
);

// Get all categories (Public)
router.get('/', optionalAuth, categoryController.getCategories);

// Slugs/names the admin has hidden (Public) — must stay above '/:parentId/...'
router.get('/hidden-list', categoryController.getHiddenList);

// Get subcategories of a category (Public)
router.get('/:parentId/subcategories', optionalAuth, categoryController.getSubcategories);

// Update subcategory (Admin only) — optional multipart "image" field
router.put(
  '/subcategories/:id',
  protect,
  restrictTo('ADMIN'),
  upload.single('image'),
  categoryController.updateSubcategory
);

// Delete subcategory (Admin only)
router.delete('/subcategories/:id', protect, restrictTo('ADMIN'), categoryController.deleteSubcategory);

// Update category (Admin only)
router.put('/:id', protect, restrictTo('ADMIN'), categoryController.updateCategory);

// Delete category (Admin only)
router.delete('/:id', protect, restrictTo('ADMIN'), categoryController.deleteCategory);

module.exports = router;
