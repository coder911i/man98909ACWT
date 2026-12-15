// const express = require('express');
// const router = express.Router();
// const blogController = require('../controllers/blog.controller');
// const { protect } = require('../middleware/auth');
// const { restrictTo } = require('../middleware/role');

// // All blog management is Admin Only
// router.use(protect, restrictTo('ADMIN'));

// router.post('/', blogController.createBlog);
// router.get('/', blogController.getBlogs);
// router.get('/:id', blogController.getBlogById);
// router.put('/:id', blogController.updateBlog);
// router.delete('/:id', blogController.deleteBlog);

// module.exports = router;

const express = require("express");
const router = express.Router();
const multer = require("multer");

const blogController = require("../controllers/blog.controller");
const { protect } = require("../middleware/auth");
const { restrictTo } = require("../middleware/role");
const { errorResponse } = require("../utils/response");

// The cover image: one JPEG/PNG/WebP file in the "image" field, up to 5 MB.
// A JSON request passes straight through.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            return cb(null, true);
        }
        return cb(
            Object.assign(new Error("Only JPEG, PNG and WebP images are allowed"), {
                statusCode: 400,
            })
        );
    },
}).single("image");

// Upload problems are the sender's to fix, so say what they are.
const receiveImage = (req, res, next) =>
    upload(req, res, (error) => {
        if (!error) return next();
        if (error.code === "LIMIT_FILE_SIZE") {
            return errorResponse(res, "The image must be 5 MB or smaller", 413);
        }
        if (error.code === "LIMIT_FIELD_VALUE") {
            return errorResponse(res, "The blog text is too long", 413);
        }
        if (error instanceof multer.MulterError) {
            return errorResponse(res, 'Send one image file in the "image" field', 400);
        }
        return next(error);
    });

// ==========================================
// PUBLIC ROUTES
// ==========================================

// Get published blogs
// GET /api/v1/blogs
router.get("/", blogController.getBlogs);

// Get one published blog by ID
// GET /api/v1/blogs/public/:id
router.get(
    "/public/:id",
    blogController.getPublicBlogById
);

// ==========================================
// ADMIN-ONLY ROUTES
// Authentication + ADMIN role required
// ==========================================

// Create blog
router.post(
    "/",
    protect,
    restrictTo("ADMIN"),
    receiveImage,
    blogController.createBlog
);

// Get blog by ID (admin)
router.get(
    "/:id",
    protect,
    restrictTo("ADMIN"),
    blogController.getBlogById
);

// Update blog
router.put(
    "/:id",
    protect,
    restrictTo("ADMIN"),
    receiveImage,
    blogController.updateBlog
);

// Delete blog
router.delete(
    "/:id",
    protect,
    restrictTo("ADMIN"),
    blogController.deleteBlog
);

module.exports = router;