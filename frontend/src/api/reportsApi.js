import BASE_URL from "../config";

/**
 * Report downloads.
 *
 * Every export endpoint answers with a text/csv stream, so the blob goes straight
 * to the browser. One helper for all of them — the sales report used to carry its
 * own copy of this logic, and five copies would drift.
 */
const downloadReport = async (path, filename, token) => {
  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) return { ok: false, status: response.status };

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    return { ok: true, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
};

const stamp = () => new Date().toISOString().slice(0, 10);

export const exportProductsCsv = (token) =>
  downloadReport("/products/admin/export", `products-${stamp()}.csv`, token);

export const exportCustomersCsv = (token) =>
  downloadReport("/users/admin/export", `customers-${stamp()}.csv`, token);

export const exportCouponsCsv = (token) =>
  downloadReport("/coupons/admin/export", `coupons-${stamp()}.csv`, token);

export const exportConsultationsCsv = (token) =>
  downloadReport("/consultations/admin/bookings/export", `consultations-${stamp()}.csv`, token);
