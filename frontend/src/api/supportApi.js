import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

/** Raising a ticket works without a token; the email is then required. */
export const createTicket = async (payload, token) =>
  json(
    await fetch(`${BASE_URL}/support`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? authHeaders(token) : {}) },
      body: JSON.stringify(payload),
    })
  );

export const getMyTickets = async (token) =>
  json(await fetch(`${BASE_URL}/support/my`, { headers: authHeaders(token) }));

export const replyToTicket = async (id, message, token) =>
  json(
    await fetch(`${BASE_URL}/support/${id}/reply`, {
      method: "POST",
      headers: { ...authHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    })
  );

export const getAllTickets = async (token, status = "") => {
  const params = new URLSearchParams();
  if (status) params.append("status", status);
  return json(await fetch(`${BASE_URL}/support?${params.toString()}`, { headers: authHeaders(token) }));
};

export const setTicketStatus = async (id, status, token) =>
  json(
    await fetch(`${BASE_URL}/support/${id}`, {
      method: "PATCH",
      headers: { ...authHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
  );
