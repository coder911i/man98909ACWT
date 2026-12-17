import BASE_URL from "../config";

const json = async (response) => {
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

/**
 * The audit trail. Read-only by design — the backend exposes no write route, so
 * nothing here can create or edit a row.
 */
export const getAuditLog = async (token, { action = "", entityType = "", page = 1, limit = 50 } = {}) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (action) params.append("action", action);
  if (entityType) params.append("entityType", entityType);

  return json(
    await fetch(`${BASE_URL}/audit?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  );
};
