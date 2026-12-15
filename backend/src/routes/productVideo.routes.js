const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams gives access to :productId
const multer = require('multer');
const { protect } = require('../middleware/auth');
const { restrictTo } = require('../middleware/role');
const tempFileStorage = require('../middleware/tempFileStorage');
const { errorResponse } = require('../utils/response');
const { MAX_VIDEO_BYTES, ALLOWED_VIDEO_MIME_TYPES } = require('../utils/videoFile');
const { TEMP_DIR } = require('../services/productVideoStorage');
const { getVideo, uploadVideo, deleteVideo } = require('../controllers/productVideo.controller');

const WRONG_TYPE = 'Only MP4 and WebM videos are allowed';

// Videos are far too big to hold in memory (as the photo upload does), so they are streamed
// to a temporary file on disk and moved into place after they have been checked.
const upload = multer({
  storage: tempFileStorage(TEMP_DIR),
  limits: { fileSize: MAX_VIDEO_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_VIDEO_MIME_TYPES.includes(file.mimetype)) return cb(null, true);
    return cb(Object.assign(new Error(WRONG_TYPE), { code: 'UNSUPPORTED_VIDEO' }), false);
  }
});

// Turns upload problems into clear 4xx answers. (Left to the general error handler they
// would reach the admin as "Internal Server Error" in production.)
const receiveVideo = (req, res, next) => {
  upload.single('video')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'UNSUPPORTED_VIDEO') return errorResponse(res, error.message, 400);
    if (error instanceof multer.MulterError) {
      return error.code === 'LIMIT_FILE_SIZE'
        ? errorResponse(res, `The video must be ${MAX_VIDEO_BYTES / (1024 * 1024)} MB or smaller`, 413)
        : errorResponse(res, 'Send only one video file, in the "video" field', 400);
    }
    return next(error);
  });
};

// The product's video (Public)
router.get('/', getVideo);

// Upload or replace the video (Admin only) - field name "video", one file
router.post('/', protect, restrictTo('ADMIN'), receiveVideo, uploadVideo);

// Delete the video (Admin only)
router.delete('/', protect, restrictTo('ADMIN'), deleteVideo);

module.exports = router;
