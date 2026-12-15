const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/env');

// Blog cover images: uploads/blogs/<uuid>.webp, stored in the database as "/uploads/blogs/..."
// (with the CDN address in front when one is set). Older blogs may hold an outside address.

const FOLDER = 'blogs';
const cdnBase = () => (config.CDN_URL ? config.CDN_URL.replace(/\/$/, '') : '');
const publicPrefix = () => `${cdnBase()}/uploads/${FOLDER}/`;
const directory = () => path.join(config.UPLOADS_DIR, FOLDER);

/** Saves an uploaded image as WebP, no larger than needed and never cropped. Returns its path. */
const saveBlogImage = async (file) => {
  let webp;
  try {
    webp = await sharp(file.buffer)
      .rotate() // phone photos carry their orientation separately
      .resize({ width: 1600, height: 16000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch (error) {
    throw Object.assign(new Error('This file is not a valid image'), { statusCode: 400 });
  }

  const filename = `${uuidv4()}.webp`;
  await fs.promises.mkdir(directory(), { recursive: true });
  await fs.promises.writeFile(path.join(directory(), filename), webp);
  return `${publicPrefix()}${filename}`;
};

/**
 * Deletes the file behind a saved image. Does nothing for anything this module did not write
 * (an outside address, another folder). A failure is logged, never thrown: the blog change
 * it follows has already happened.
 */
const removeBlogImage = async (url) => {
  if (!url || !url.startsWith(publicPrefix())) return;
  const filename = url.slice(publicPrefix().length);
  if (!/^[\w-]+\.webp$/.test(filename)) return;
  try {
    await fs.promises.unlink(path.join(directory(), filename));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn(`[uploads] Could not delete blog image ${filename}: ${error.message}`);
  }
};

module.exports = { saveBlogImage, removeBlogImage };
