import BASE_URL from "../config";

/**
 * Published homepage copy for a section. The server filters to active points, so
 * whatever comes back is safe to show.
 */
export const getContentPoints = async (section) => {
  try {
    const response = await fetch(`${BASE_URL}/content/${section}`);
    const result = await response.json().catch(() => ({}));
    return { ok: response.ok, data: result.data?.points || [] };
  } catch {
    return { ok: false, data: [] };
  }
};
