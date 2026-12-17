import BASE_URL from "../config";

/**
 * Account cart.
 *
 * The guest cart is localStorage-only; this is the server copy. The one call
 * that matters here is `mergeCart`, made once right after sign-in so nothing
 * added before signing in is lost.
 */

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

// A cart call must never take the page down. A network failure is a normal
// failed result the caller can ignore, not an unhandled rejection.
const safe = async (call, fallbackMessage) => {
  try {
    return await call();
  } catch (error) {
    return { ok: false, status: 0, message: fallbackMessage };
  }
};

const authHeaders = (token) => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`
});

/**
 * Push the guest cart to the server and get back what was kept.
 *
 * Returns `{ ok, data: { merged, capped, dropped, items } }`. The caller is
 * expected to look at `capped` and `dropped` — a cart that silently lost a line
 * is worse than one that says why.
 */
export const mergeCart = (token, items) =>
  safe(
    async () => {
      const response = await fetch(`${BASE_URL}/cart/merge`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({ items })
      });
      return json(response);
    },
    "Could not sync your cart."
  );

export const getCart = (token) =>
  safe(
    async () => {
      const response = await fetch(`${BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return json(response);
    },
    "Could not load your cart."
  );

export const saveCart = (token, items) =>
  safe(
    async () => {
      const response = await fetch(`${BASE_URL}/cart`, {
        method: "PUT",
        headers: authHeaders(token),
        body: JSON.stringify({ items })
      });
      return json(response);
    },
    "Could not save your cart."
  );
