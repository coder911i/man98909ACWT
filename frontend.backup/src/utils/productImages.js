// Rules and small helpers for the admin product-image manager. They mirror what the
// backend accepts (src/routes/productImage.routes.js): JPEG/PNG/WebP, 10 MB per file,
// 10 files per request. Checking here first gives the admin a clear message - the server's
// own upload errors reach the browser only as a generic "Internal Server Error".

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 10;

/**
 * Splits a chosen file list into the files worth sending and a list of plain-English
 * reasons for the ones that were left out.
 */
export const validateImageFiles = (files) => {
  const valid = [];
  const problems = [];

  Array.from(files || []).forEach((file) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      problems.push(`"${file.name}" was skipped - only JPEG, PNG or WebP images are allowed.`);
    } else if (file.size > MAX_IMAGE_BYTES) {
      problems.push(`"${file.name}" was skipped - it is larger than 10 MB.`);
    } else if (valid.length >= MAX_FILES_PER_UPLOAD) {
      problems.push(`"${file.name}" was skipped - at most ${MAX_FILES_PER_UPLOAD} images can be added at a time.`);
    } else {
      valid.push(file);
    }
  });

  return { valid, problems };
};

/**
 * Uploaded images are stored as "/uploads/..." and served by the API host (not the
 * "/api/v1" part of the API address); a CDN gives a full URL, which is used as it is.
 */
export const imageSrc = (url, apiBase) => {
  if (!url) return "";
  if (/^https?:\/\//.test(url)) return url;
  return `${String(apiBase || "").replace(/\/api\/v1\/?$/, "")}${url}`;
};

/**
 * The id order after moving one image a step earlier (delta -1) or later (+1), or null
 * when it cannot move. The main image is always shown first, so it never moves and
 * nothing can be moved in front of it.
 */
export const planMove = (images, imageId, delta) => {
  const from = images.findIndex((image) => image.id === imageId);
  if (from === -1) return null;

  const to = from + delta;
  if (to < 0 || to >= images.length) return null;
  if (images[from].isPrimary || images[to].isPrimary) return null;

  const ids = images.map((image) => image.id);
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
};

/** The id order with `oldId` swapped for `newId` in the same slot (used when replacing an image). */
export const orderAfterReplace = (images, oldId, newId) =>
  images.map((image) => (image.id === oldId ? newId : image.id));

/** The confirmation question for deleting one image, spelling out what will happen. */
export const buildDeleteImageMessage = (image, imageCount) => {
  if (imageCount <= 1) {
    return "Delete the only image of this product? The product will have no picture until you add another one.";
  }
  if (image.isPrimary) {
    return "Delete the main image? The next image will become the main image.";
  }
  return "Delete this image? This cannot be undone.";
};
