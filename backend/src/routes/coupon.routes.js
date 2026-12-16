const express = require('express');
const router = express.Router();
const { protect, optionalAuth } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const couponController = require('../controllers/coupon.controller');

// Coupons applicable to a product — shown below the product (Public)
router.get('/product/:productId', couponController.getCouponsForProduct);

// Preview a coupon's discount before checkout (Public — guest checkout too)
router.post('/validate', optionalAuth, couponController.validateCoupon);

// The login-reward coupon the pop-up advertises (Public) - above '/:id'
router.get('/login-offer', couponController.getLoginOffer);

// Coupon management (Admin only)
router.post('/', protect, restrictTo('ADMIN'), couponController.createCoupon);
router.get('/', protect, restrictTo('ADMIN'), couponController.getCoupons);
router.get('/:id', protect, restrictTo('ADMIN'), couponController.getCouponById);
router.put('/:id', protect, restrictTo('ADMIN'), couponController.updateCoupon);
router.delete('/:id', protect, restrictTo('ADMIN'), couponController.deleteCoupon);

module.exports = router;

// Coupon report as CSV (Admin Only)
router.get('/admin/export', protect, restrictTo('ADMIN'), couponController.exportCouponsCsv);
