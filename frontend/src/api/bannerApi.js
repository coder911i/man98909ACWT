import BASE_URL from "../config";

/**
 * Live homepage banners. The server already filters by active flag and date
 * window, so whatever comes back is safe to show.
 */
export const getBanners = async () => {
  try {
    const response = await fetch(`${BASE_URL}/banners`);
    const result = await response.json().catch(() => ({}));
    return { ok: response.ok, data: result.data?.banners || [] };
  } catch {
    return { ok: false, data: [] };
  }
};
