const fs = require('fs');
const path = require('path');
const config = require('../config/env');

// Where product videos live on disk: next to the product's photos, inside UPLOADS_DIR.
//   <UPLOADS_DIR>/products/<productId>/<uuid>_video.<mp4|webm>
const PRODUCTS_ROOT = path.join(config.UPLOADS_DIR, 'products');
// Uploads are written here first. express.static does not serve dot-folders, so a
// half-received or rejected file is never publicly reachable.
const TEMP_DIR = path.join(config.UPLOADS_DIR, '.tmp');

const VIDEO_FILE_PATTERN = /_video\.(mp4|webm)$/;

const productDir = (productId) => path.join(PRODUCTS_ROOT, productId);

const publicUrl = (productId, fileName) => {
  const cdn = config.CDN_URL ? config.CDN_URL.replace(/\/$/, '') : '';
  return `${cdn}/uploads/products/${productId}/${fileName}`;
};

/** Deletes a file if it is there. Never throws: a stray file must not fail the request. */
const removeFile = async (file) => {
  try {
    await fs.promises.unlink(file);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`[uploads] Could not delete ${file}: ${error.message}`);
  }
};

/** Deletes the file behind a stored video URL. Only ever touches a video inside that product's folder. */
const removeVideoFile = async (productId, videoUrl) => {
  const fileName = path.posix.basename(String(videoUrl || ''));
  if (!VIDEO_FILE_PATTERN.test(fileName)) return;
  await removeFile(path.join(productDir(productId), fileName));
};

/**
 * Deletes every video file of a product (used when the product itself is deleted). Works from
 * the folder rather than the database, so it needs no table and also clears any leftovers.
 */
const removeAllVideoFiles = async (productId) => {
  let names;
  try {
    names = await fs.promises.readdir(productDir(productId));
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`[uploads] Could not read product folder: ${error.message}`);
    return;
  }
  await Promise.all(
    names.filter((name) => VIDEO_FILE_PATTERN.test(name)).map((name) => removeFile(path.join(productDir(productId), name)))
  );
};

module.exports = { TEMP_DIR, productDir, publicUrl, removeFile, removeVideoFile, removeAllVideoFiles };
