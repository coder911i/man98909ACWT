import BASE_URL from "../config";

// A product's one video (backend: src/routes/productVideo.routes.js).
// Every call resolves to { ok, status, ...body } and never rejects on an HTTP error;
// a network failure rejects with a TypeError, as fetch does.

const send = async (path, options) => {
  const response = await fetch(`${BASE_URL}${path}`, options);
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

// Public. data is the video, or null when the product has none.
export const getProductVideo = (productId) => send(`/products/${productId}/video`);

// Admin. Removes the record and the file.
export const deleteProductVideo = (productId, token) =>
  send(`/products/${productId}/video`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });

const cancelled = () => Object.assign(new Error("Upload cancelled"), { name: "AbortError" });

/**
 * Admin. Adds the product's video, or replaces the current one.
 * Uses XMLHttpRequest because fetch cannot report how much of a large upload has been sent.
 *   onProgress(percent)  0-100 as the file is sent
 *   signal               an AbortSignal to cancel; the promise then rejects with an AbortError
 */
export const uploadProductVideo = (productId, file, token, { onProgress, signal } = {}) =>
  new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(cancelled());
      return;
    }

    const request = new XMLHttpRequest();
    request.open("POST", `${BASE_URL}/products/${productId}/video`);
    request.setRequestHeader("Authorization", `Bearer ${token}`);

    if (onProgress) {
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
      };
    }

    request.onload = () => {
      let body = {};
      try {
        body = JSON.parse(request.responseText);
      } catch (error) {
        // a proxy in front of the API may answer with an HTML error page
      }
      const message =
        body.message ||
        (request.status === 413 ? "The server refused the video because it is too large." : undefined);
      resolve({
        ...body,
        message,
        ok: request.status >= 200 && request.status < 300,
        status: request.status,
      });
    };
    request.onerror = () => reject(new TypeError("Network error while uploading the video"));
    request.onabort = () => reject(cancelled());

    if (signal) signal.addEventListener("abort", () => request.abort());

    const formData = new FormData();
    formData.append("video", file);
    request.send(formData);
  });
