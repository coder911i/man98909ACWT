const express = require('express');
const router = express.Router();
const { checkDatabase } = require('../config/dbHealth');

const authRoutes = require('./auth.routes');
const orderRoutes = require('./order.routes');
const paymentRoutes = require('./payment.routes');
const categoryRoutes = require('./category.routes');
const productRoutes = require('./product.routes');
const productImageRoutes = require('./productImage.routes');
const productVideoRoutes = require('./productVideo.routes');
const productOptionRoutes = require('./productOption.routes');
const productFaqRoutes = require('./productFaq.routes');
const optionGroupRoutes = require('./optionGroup.routes');
const productReviewRoutes = require('./productReview.routes');
const reviewRoutes = require('./review.routes');
const couponRoutes = require('./coupon.routes');
const addressRoutes = require('./address.routes');
const userRoutes = require('./user.routes');
const contactRoutes = require('./contact.routes');
const blogRoutes = require('./blog.routes');
const vaidikVidhyaRoutes = require('./vaidikVidhya.routes');
const shiprocketRoutes = require('./shiprocket.routes');
const productOnDemandRoutes = require('./productOnDemand.routes');
const consultationRoutes = require('./consultation.routes');
const announcementRoutes = require('./announcement.routes');
const settingsRoutes = require('./settings.routes');
const mobileNumerologyRoutes = require('./mobileNumerology.routes');
const mobileNumberRequestRoutes = require('./mobileNumberRequest.routes');
const rudrakshaRoutes = require('./rudraksha.routes');
const newsletterRoutes = require('./newsletter.routes');
const wishlistRoutes = require('./wishlist.routes');
const cartRoutes = require('./cart.routes');
const auditRoutes = require('./audit.routes');
const bannerRoutes = require('./banner.routes');
const faqRoutes = require('./faq.routes');
const contentRoutes = require('./content.routes');
const returnRoutes = require('./return.routes');
const supportRoutes = require('./support.routes');

// Mount routes
router.use('/auth', authRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/products/:productId/images', productImageRoutes);
router.use('/products/:productId/video', productVideoRoutes);
router.use('/products/:productId/options', productOptionRoutes);
router.use('/products/:productId/faqs', productFaqRoutes);
router.use('/options', optionGroupRoutes);
router.use('/products/:productId/reviews', productReviewRoutes);
router.use('/reviews', reviewRoutes);
router.use('/coupons', couponRoutes);
router.use('/addresses', addressRoutes);
router.use('/users', userRoutes);
router.use('/contact', contactRoutes);
router.use('/blogs', blogRoutes);
router.use('/vaidik-vidhya', vaidikVidhyaRoutes);
router.use('/product-on-demand', productOnDemandRoutes);
router.use('/admin/kpi', require('./kpi.routes'));
router.use('/admin/backup', require('./backup.routes'));
router.use('/whatsapp', require('./whatsapp.routes'));

// PRD Phase E: the sitemap is generated from the database, not a hand-written file
// that goes stale the moment a product is added.
router.get('/sitemap.xml', require('../controllers/sitemap.controller').getSitemap);
router.use('/consultations', consultationRoutes);
router.use('/announcements', announcementRoutes);
router.use('/settings', settingsRoutes);
router.use('/numerology', mobileNumerologyRoutes);
router.use('/mobile-number-requests', mobileNumberRequestRoutes);
router.use('/rudraksha', rudrakshaRoutes);
router.use('/newsletter', newsletterRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/cart', cartRoutes);
router.use('/audit', auditRoutes);
router.use('/banners', bannerRoutes);
router.use('/faqs', faqRoutes);
router.use('/content', contentRoutes);
router.use('/returns', returnRoutes);
router.use('/support', supportRoutes);
// Mounted as '/courier' rather than '/shiprocket' — Shiprocket's own
// webhook-URL field rejects URLs containing "shiprocket"/"kartrocket"/"sr"/"kr".
router.use('/courier', shiprocketRoutes);

// Health check endpoint — includes a real DB round-trip, so a dead Prisma
// query engine shows up as 503 instead of a misleading "UP"
router.get('/health', async (req, res) => {
  const database = await checkDatabase();

  res.status(database.ok ? 200 : 503).json({
    status: database.ok ? 'UP' : 'DEGRADED',
    timestamp: new Date().toISOString(),
    service: 'astro-backend',
    database: database.ok
      ? { status: 'UP', latencyMs: database.latencyMs }
      : { status: 'DOWN', error: database.error }
  });
});

module.exports = router;
