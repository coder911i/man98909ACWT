const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { prisma } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { HEADER_BYTES, detectVideoType } = require('../utils/videoFile');
const storage = require('../services/productVideoStorage');

const NOT_SET_UP =
  'Product videos are not set up in the database yet. Run the add_product_videos migration, then try again.';

// P2021 = "table does not exist": the code is deployed but the migration has not been run.
const isMissingTable = (error) => Boolean(error) && error.code === 'P2021';

const readHeader = async (file) => {
  const handle = await fs.promises.open(file, 'r');
  try {
    const buffer = Buffer.alloc(HEADER_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, HEADER_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

const findProduct = (productId) => prisma.product.findUnique({ where: { id: productId }, select: { id: true } });

/**
 * GET /api/v1/products/:productId/video
 * The product's video, or data: null when it has none (Public)
 */
const getVideo = async (req, res, next) => {
  try {
    const { productId } = req.params;

    if (!(await findProduct(productId))) {
      return errorResponse(res, `Product with ID ${productId} not found`, 404);
    }

    let video = null;
    try {
      video = await prisma.productVideo.findUnique({ where: { productId } });
    } catch (error) {
      // Before the migration runs there simply is no video - the product page must not break.
      if (!isMissingTable(error)) throw error;
    }

    return successResponse(res, 'Product video retrieved successfully', video);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/products/:productId/video
 * Upload the product's video, replacing the current one if there is one (Admin Only)
 * Accepts: multipart/form-data  field name = "video"
 */
const uploadVideo = async (req, res, next) => {
  const tempFile = req.file && req.file.path;

  // Cleanup that finishes BEFORE the response is sent. The `finally` below still
  // runs as a safety net, but a caller that asserts "no temp file left" the
  // moment the response arrives must not race an async unlink.
  const discardTemp = async () => {
    if (tempFile) await storage.removeFile(tempFile);
  };

  try {
    const { productId } = req.params;

    if (!req.file) {
      return errorResponse(res, 'No video uploaded. Send one file in the "video" field.', 400);
    }

    const product = await findProduct(productId);
    if (!product) {
      await discardTemp();
      return errorResponse(res, `Product with ID ${productId} not found`, 404);
    }

    const type = detectVideoType(await readHeader(tempFile));
    if (!type) {
      await discardTemp();
      return errorResponse(res, 'This file is not a valid MP4 or WebM video', 400);
    }

    let existing;
    try {
      existing = await prisma.productVideo.findUnique({ where: { productId: product.id } });
    } catch (error) {
      if (isMissingTable(error)) {
        await discardTemp();
        return errorResponse(res, NOT_SET_UP, 503);
      }
      throw error;
    }

    const fileName = `${uuidv4()}_video.${type.ext}`;
    const directory = storage.productDir(product.id);
    const target = path.join(directory, fileName);
    await fs.promises.mkdir(directory, { recursive: true });
    await fs.promises.rename(tempFile, target);

    const data = {
      videoUrl: storage.publicUrl(product.id, fileName),
      mimeType: type.mimeType,
      sizeBytes: req.file.size
    };

    let video;
    try {
      video = await prisma.productVideo.upsert({
        where: { productId: product.id },
        create: { productId: product.id, ...data },
        update: data
      });
    } catch (error) {
      await storage.removeFile(target); // the old video, if any, is still in place
      throw error;
    }

    // Only now that the new one is saved is the old file removed.
    if (existing) await storage.removeVideoFile(product.id, existing.videoUrl);

    return successResponse(
      res,
      existing ? 'Video replaced successfully' : 'Video uploaded successfully',
      video,
      existing ? 200 : 201
    );
  } catch (error) {
    next(error);
  } finally {
    // Gone already if it was moved into place; otherwise this clears a rejected upload.
    if (tempFile) await storage.removeFile(tempFile);
  }
};

/**
 * DELETE /api/v1/products/:productId/video
 * Delete the product's video - the database record and the file (Admin Only)
 */
const deleteVideo = async (req, res, next) => {
  try {
    const { productId } = req.params;

    let video;
    try {
      video = await prisma.productVideo.findUnique({ where: { productId } });
    } catch (error) {
      if (isMissingTable(error)) return errorResponse(res, NOT_SET_UP, 503);
      throw error;
    }
    if (!video) {
      return errorResponse(res, 'This product has no video', 404);
    }

    await prisma.productVideo.delete({ where: { productId } });
    await storage.removeVideoFile(productId, video.videoUrl);

    return successResponse(res, 'Video deleted successfully', {});
  } catch (error) {
    next(error);
  }
};

module.exports = { getVideo, uploadVideo, deleteVideo };
