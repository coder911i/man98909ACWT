import BASE_URL from "../config";

/**
 * Turns a stored image path into something an <img> can load.
 *
 * Absolute URLs pass through; relative upload paths are served from the API
 * host, not the API path. One copy, because the homepage and the new-arrivals
 * grid were about to have two.
 */
export const getImageSrc = (url) => {
  if (!url) return "/placeholder.png";
  if (/^https?:\/\//.test(url)) return url;
  return `${BASE_URL.replace(/\/api\/v1\/?$/, "")}${url}`;
};
