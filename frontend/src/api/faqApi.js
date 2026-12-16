import BASE_URL from "../config";

/**
 * Published site FAQs, grouped by category. The server already filters to active
 * entries, so whatever comes back is safe to show.
 */
export const getFaqs = async () => {
  try {
    const response = await fetch(`${BASE_URL}/faqs`);
    const result = await response.json().catch(() => ({}));
    return { ok: response.ok, data: result.data?.faqs || {} };
  } catch {
    return { ok: false, data: {} };
  }
};
