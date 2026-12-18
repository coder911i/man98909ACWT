import BASE_URL from "../config";

// Admin product-image endpoints (backend: src/routes/productImage.routes.js).
// Every call resolves to { ok, status, ...body } and never throws on an HTTP error;
// a network failure still rejects, as fetch does.

const send = async (path, options) => {
  const response = await fetch(`${BASE_URL}${path}`, options);
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

const authJson = (path, method, token, body) =>
  send(path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });

// Public. All images of a product, main image first, then in display order.
export const listProductImages = (productId) => send(`/products/${productId}/images`);

// Adds images (up to 10 per call). The first image of a product with none becomes its main image.
export const uploadProductImages = (productId, files, token) => {
  const formData = new FormData();
  files.forEach((file) => formData.append("images", file));
  // No Content-Type here - the browser adds the multipart boundary itself.
  return send(`/products/${productId}/images`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
};

export const setMainProductImage = (productId, imageId, token) =>
  authJson(`/products/${productId}/images/${imageId}/primary`, "PATCH", token);

// `order` is every image id of the product, in the order they should be shown.
export const reorderProductImages = (productId, order, token) =>
  authJson(`/products/${productId}/images/reorder`, "PATCH", token, { order });

// Removes the database record and both files on the server.
export const deleteProductImage = (productId, imageId, token) =>
  authJson(`/products/${productId}/images/${imageId}`, "DELETE", token);
