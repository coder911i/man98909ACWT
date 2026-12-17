const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const { authLimiter, refreshLimiter } = require('../middleware/rateLimit');
const { verifyOrigin } = require('../middleware/csrf');

// Public: whether sign-in currently includes the mobile OTP step
router.get('/config', authController.getAuthConfig);

router.post('/signup', authLimiter, authController.signup);
router.post('/login', authLimiter, authController.login);

// Google Identity Services sign-in (5% first-sign-in coupon for new accounts)
router.post('/google', authLimiter, authController.googleLogin);

// Phone OTP step for customers (needs the challengeToken from login/signup)
router.post('/otp/send', authLimiter, authController.sendPhoneOtp);
router.post('/otp/verify', authLimiter, authController.verifyPhoneOtp);

// Cookie-authenticated endpoints: SameSite=Lax already blocks the refresh
// cookie being sent on a cross-site POST, verifyOrigin is defense-in-depth.
router.post('/refresh', refreshLimiter, verifyOrigin, authController.refresh);
router.post('/logout', verifyOrigin, authController.logout);

router.post('/change-password', authLimiter, protect, authController.changePassword);
// Admin panel only (Account Settings): the login email, the password, or both at once.
router.post('/change-login', authLimiter, protect, restrictTo('ADMIN'), authController.changeLogin);

router.get('/me', protect, authController.getMe);

module.exports = router;
