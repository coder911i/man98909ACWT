const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const { prisma } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const config = require('../config/env');

/** Absolute path to the product images folder (inside UPLOADS_DIR) */
const UPLOADS_ROOT = path.join(config.UPLOADS_DIR, 'products');

/**
 * Build public URL paths stored in DB
 *  imageUrl  → /uploads/products/{productId}/{uuid}_full.webp
 *  thumbUrl  → /uploads/products/{productId}/{uuid}_thumb.webp
 */
const buildPaths = (productId, fileUuid) => {
  const cdn = config.CDN_URL ? config.CDN_URL.replace(/\/$/, '') : '';
  return {
    dir: path.join(UPLOADS_ROOT, productId),
    fullDisk: path.join(UPLOADS_ROOT, productId, `${fileUuid}_full.webp`),
    thumbDisk: path.join(UPLOADS_ROOT, productId, `${fileUuid}_thumb.webp`),
    imageUrl: `${cdn}/uploads/products/${productId}/${fileUuid}_full.webp`,
    thumbUrl: `${cdn}/uploads/products/${productId}/${fileUuid}_thumb.webp`
  };
};

/**
 * POST /api/v1/products/:productId/images
 * Upload one or more images for a product (Admin Only)
 * Accepts: multipart/form-data  field name = "images"
 */
const uploadImages = async (req, res, next) => {
  try {
    const { productId } = req.params;

    // Verify product exists
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return errorResponse(res, `Product with ID ${productId} not found`, 404);
    }

    if (!req.files || req.files.length === 0) {
      return errorResponse(res, 'No files uploaded', 400);
    }

    // Count existing images to set display_order
    const existingCount = await prisma.productImage.count({ where: { productId } });

    const saved = [];

    for (let i = 0; i < req.files.length; i++) {
      const fileUuid = uuidv4();
      const { dir, fullDisk, thumbDisk, imageUrl, thumbUrl } = buildPaths(productId, fileUuid);

      // Ensure directory exists
      fs.mkdirSync(dir, { recursive: true });

      const srcBuffer = req.files[i].buffer;

      // Save full-size WebP (max 1200px wide, quality 85)
      await sharp(srcBuffer)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toFile(fullDisk);

      // Save 300×300 thumbnail WebP (cover crop)
      await sharp(srcBuffer)
        .resize(300, 300, { fit: 'cover' })
        .webp({ quality: 80 })
        .toFile(thumbDisk);

      // First image overall becomes primary automatically
      const isFirst = existingCount === 0 && i === 0;

      const record = await prisma.productImage.create({
        data: {
          id: fileUuid,
          productId,
          imageUrl,
          thumbUrl,
          isPrimary: isFirst,
          displayOrder: existingCount + i
        }
      });

      saved.push(record);
    }

    return successResponse(res, 'Images uploaded successfully', saved, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/:productId/images
 * List all images for a product (Public)
 */
const getImages = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return errorResponse(res, `Product with ID ${productId} not found`, 404);
    }

    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }]
    });

    return successResponse(res, 'Images retrieved successfully', images);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/products/:productId/images/:imageId/primary
 * Set an image as the primary image for the product (Admin Only)
 */
const setPrimary = async (req, res, next) => {
  try {
    const { productId, imageId } = req.params;

    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId }
    });
    if (!image) {
      return errorResponse(res, 'Image not found for this product', 404);
    }

    // Transaction: unset all, then set the target
    await prisma.$transaction([
      prisma.productImage.updateMany({
        where: { productId },
        data: { isPrimary: false }
      }),
      prisma.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true }
      })
    ]);

    const updated = await prisma.productImage.findUnique({ where: { id: imageId } });
    return successResponse(res, 'Primary image updated', updated);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/products/:productId/images/reorder
 * Reorder images by supplying an ordered array of image IDs (Admin Only)
 * Body: { order: ["imageId1", "imageId2", ...] }
 */
const reorderImages = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { order } = req.body;

    if (!Array.isArray(order) || order.length === 0) {
      return errorResponse(res, 'Provide a non-empty "order" array of image IDs', 400);
    }

    const updates = order.map((id, index) =>
      prisma.productImage.updateMany({
        where: { id, productId },
        data: { displayOrder: index }
      })
    );

    await prisma.$transaction(updates);

    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }]
    });

    return successResponse(res, 'Images reordered successfully', images);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/products/:productId/images/:imageId
 * Delete a product image (Admin Only) — removes DB record AND disk files
 */
const deleteImage = async (req, res, next) => {
  try {
    const { productId, imageId } = req.params;

    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId }
    });
    if (!image) {
      return errorResponse(res, 'Image not found for this product', 404);
    }

    // Remove disk files (best-effort)
    const { fullDisk, thumbDisk } = buildPaths(productId, imageId);
    [fullDisk, thumbDisk].forEach((filePath) => {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (_) { /* ignore */ }
    });

    await prisma.productImage.delete({ where: { id: imageId } });

    // If deleted image was primary, promote the next one by displayOrder
    if (image.isPrimary) {
      const next_ = await prisma.productImage.findFirst({
        where: { productId },
        orderBy: { displayOrder: 'asc' }
      });
      if (next_) {
        await prisma.productImage.update({
          where: { id: next_.id },
          data: { isPrimary: true }
        });
      }
    }

    return successResponse(res, 'Image deleted successfully', {});
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadImages,
  getImages,
  setPrimary,
  reorderImages,
  deleteImage
};
