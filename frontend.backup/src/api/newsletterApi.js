import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

/** Footer signup. Idempotent on the server, so a repeat press is not an error. */
export const subscribeToNewsletter = async (email, source = "footer") =>
  json(
    await fetch(`${BASE_URL}/newsletter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, source }),
    })
  );

/* ----------------------------------------------------------------- admin */

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

export const adminGetSubscribers = async (token, { limit = 100, offset = 0 } = {}) =>
  json(
    await fetch(`${BASE_URL}/newsletter/admin?limit=${limit}&offset=${offset}`, {
      headers: authHeaders(token),
    })
  );

export const adminUnsubscribe = async (id, token) =>
  json(
    await fetch(`${BASE_URL}/newsletter/admin/${id}/unsubscribe`, {
      method: "PATCH",
      headers: authHeaders(token),
    })
  );
