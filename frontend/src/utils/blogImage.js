import { ALLOWED_IMAGE_TYPES } from "./productImages";

// The blog cover image, as the backend accepts it (src/routes/blog.routes.js).
export const MAX_BLOG_IMAGE_BYTES = 5 * 1024 * 1024;

/** A message saying why the file cannot be used, or "" when it can. */
export const validateBlogImage = (file) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return "Only JPEG, PNG or WebP images are allowed.";
  if (file.size > MAX_BLOG_IMAGE_BYTES) return "The image must be 5 MB or smaller.";
  return "";
};

/**
 * What the blog form sends. Fields left undefined are not sent. Without a new file or
 * `removeImage`, the saved image stays as it is.
 */
export const buildBlogFormData = (fields, { imageFile, removeImage }) => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    if (value !== undefined) data.append(name, value);
  });
  if (imageFile) data.append("image", imageFile);
  else if (removeImage) data.append("removeImage", "true");
  return data;
};
