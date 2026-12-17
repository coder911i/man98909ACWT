const express = require('express');
const router = express.Router();
const productController = require('../controllers/product.controller');
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');

// Create a product (Admin only)
router.post('/', protect, restrictTo('ADMIN'), productController.createProduct);

// Update a product (Admin only)
router.put('/:id', protect, restrictTo('ADMIN'), productController.updateProduct);

// Delete a product (Admin only)
router.delete('/:id', protect, restrictTo('ADMIN'), productController.deleteProduct);

// Get all products (Public with filters; an admin token also unlocks drafts)
router.get('/', optionalAuth, productController.getProducts);

// Top rated products (avg rating above 3) across all categories (Public) — must stay above '/:id'
router.get('/top-rated', productController.getTopRatedProducts);

// Admin-curated homepage row. Declared before '/:id' so it is never read as a
// product id.
router.get('/featured', productController.getFeaturedProducts);
// PRD H1.4: Best Sellers, auto with an admin override.
router.get('/best-sellers', productController.getBestSellers);

// Search type-ahead suggestions (Public) — must stay above '/:id'
router.get('/suggest', productController.suggestProducts);

// Suggested / related products — same subcategory & category (Public)
router.get('/:id/related', optionalAuth, productController.getRelatedProducts);

// Cheap add-on products offered at checkout (Public) — must stay above '/:id'
router.get('/addons', productController.getAddOns);

// Get a single product (Public)
// Admin inventory (declared before '/:id' so it can never be read as a product id)
router.get('/admin/inventory', protect, restrictTo('ADMIN'), productController.getInventory);
router.patch('/admin/inventory', protect, restrictTo('ADMIN'), productController.adjustInventory);

// Catalogue report as CSV (Admin Only)
router.get('/admin/export', protect, restrictTo('ADMIN'), productController.exportProductsCsv);
// PRD B3: bulk import. Dry run unless commit=true.
router.post('/admin/import', protect, restrictTo('ADMIN'), productController.importProductsCsv);

router.get('/:id', optionalAuth, productController.getProductById);

module.exports = router;
