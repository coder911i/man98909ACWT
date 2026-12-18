import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

/** Orders whose money still has to go back to the buyer. */
export const getRefundQueue = async (token) =>
  json(await fetch(`${BASE_URL}/orders/admin/refunds`, { headers: authHeaders(token) }));

/** Records that the money was returned. This is a record, not a payment call. */
export const markRefunded = async (id, note, token) =>
  json(
    await fetch(`${BASE_URL}/orders/admin/refunds/${id}`, {
      method: "PATCH",
      headers: { ...authHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    })
  );
