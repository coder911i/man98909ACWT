import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

// A wishlist read must never take the page down: a network failure is reported
// as a normal failed result, not an unhandled rejection.
const safe = async (call) => {
  try {
    return await call();
  } catch (error) {
    return { ok: false, status: 0, message: "Wishlist is unavailable right now." };
  }
};

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

/** Saved product cards for the account page. */
export const getWishlist = async (token) =>
  safe(() => json(fetch(`${BASE_URL}/wishlist`, { headers: authHeaders(token) }).then((r) => r)));

/** Just the ids — the product page only needs to know whether to fill the heart. */
export const getWishlistIds = async (token) =>
  safe(async () => json(await fetch(`${BASE_URL}/wishlist/ids`, { headers: authHeaders(token) })));

export const addToWishlist = async (productId, token) =>
  safe(async () => json(await fetch(`${BASE_URL}/wishlist/${productId}`, { method: "POST", headers: authHeaders(token) })));

export const removeFromWishlist = async (productId, token) =>
  safe(async () => json(await fetch(`${BASE_URL}/wishlist/${productId}`, { method: "DELETE", headers: authHeaders(token) })));
