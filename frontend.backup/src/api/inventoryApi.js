import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

/**
 * Stock overview for the admin screen.
 * @param {string} token admin access token
 * @param {{filter?: "all"|"low"|"out", search?: string, page?: number, limit?: number}} options
 */
export const getInventory = async (token, { filter = "all", search = "", page = 1, limit = 50 } = {}) => {
  const params = new URLSearchParams({ filter, page: String(page), limit: String(limit) });
  if (search) params.append("search", search);

  return json(await fetch(`${BASE_URL}/products/admin/inventory?${params.toString()}`, {
    headers: authHeaders(token),
  }));
};

/** Applies a batch of { id, stockQuantity } updates. */
export const updateInventory = async (updates, token) =>
  json(
    await fetch(`${BASE_URL}/products/admin/inventory`, {
      method: "PATCH",
      headers: { ...authHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({ updates }),
    })
  );
