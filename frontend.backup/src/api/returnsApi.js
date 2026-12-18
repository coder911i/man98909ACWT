import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

/** Submits a return request for a delivered order. */
export const createReturn = async ({ orderId, reason }, token) =>
  json(
    await fetch(`${BASE_URL}/returns`, {
      method: "POST",
      headers: { ...authHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, reason }),
    })
  );

/** The signed-in customer's own requests. */
export const getMyReturns = async (token) =>
  json(await fetch(`${BASE_URL}/returns/my`, { headers: authHeaders(token) }));

/** Admin queue. */
export const getAllReturns = async (token, status = "") => {
  const params = new URLSearchParams();
  if (status) params.append("status", status);
  return json(
    await fetch(`${BASE_URL}/returns?${params.toString()}`, { headers: authHeaders(token) })
  );
};

/** Admin decision: approved | rejected. */
export const decideReturn = async (id, { status, note }, token) =>
  json(
    await fetch(`${BASE_URL}/returns/${id}`, {
      method: "PATCH",
      headers: { ...authHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({ status, note }),
    })
  );
