const fs = require('fs');
const path = require('path');

// Startup checks for the folder that holds uploaded images (UPLOADS_DIR).
//
// A deploy that replaces the app folder deletes everything inside it, and
// uploads are user content that is not in git. So the folder has to live
// OUTSIDE the app folder. Nothing in here deletes or overwrites anything.

/** True when `child` is the same as, or lives inside, `parent`. */
const isInside = (parent, child) => {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  if (rel === '') return true;
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};

/**
 * Copies every file under `from` into `to` that is not already there. Existing
 * files are never overwritten and nothing is ever deleted, so running it again
 * (every start) is harmless. Returns how many files were copied.
 */
const copyMissing = async (from, to) => {
  let entries;
  try {
    entries = await fs.promises.readdir(from, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }

  let copied = 0;
  for (const entry of entries) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);

    if (entry.isDirectory()) {
      copied += await copyMissing(source, target);
    } else if (entry.isFile()) {
      await fs.promises.mkdir(to, { recursive: true });
      try {
        await fs.promises.copyFile(source, target, fs.constants.COPYFILE_EXCL);
        copied += 1;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
    }
  }
  return copied;
};

/**
 * Run once when the server starts. Reports where images are stored, warns when
 * that place would not survive a deploy, checks it is writable, and carries any
 * images that were committed in the repo's own `uploads` folder over to
 * UPLOADS_DIR. Never throws - a problem here must not stop the site starting.
 */
const prepareUploads = async ({ uploadsDir, bundledDir, appRoot, nodeEnv }, log = console) => {
  try {
    log.log(`[uploads] Storing images in ${uploadsDir}`);

    if (isInside(appRoot, uploadsDir)) {
      if (nodeEnv === 'production') {
        log.warn(
          `[uploads] WARNING: ${uploadsDir} is inside the app folder. A deploy that replaces the app folder ` +
            'deletes every uploaded image. Set UPLOADS_DIR to a folder outside the app to keep them.'
        );
      }
      return { copied: 0 };
    }

    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.accessSync(uploadsDir, fs.constants.W_OK);

    // Images committed in the repo are copied across once; the repo's copy stays as a fallback.
    if (isInside(bundledDir, uploadsDir) || isInside(uploadsDir, bundledDir)) return { copied: 0 };

    const copied = await copyMissing(bundledDir, uploadsDir);
    if (copied > 0) {
      log.log(`[uploads] Copied ${copied} image file(s) from the app's uploads folder into ${uploadsDir}`);
    }
    return { copied };
  } catch (error) {
    log.error(
      `[uploads] Problem with the uploads folder ${uploadsDir}: ${error.message}. ` +
        'Uploading images will fail until this is fixed.'
    );
    return { copied: 0, error };
  }
};

module.exports = { isInside, copyMissing, prepareUploads };
