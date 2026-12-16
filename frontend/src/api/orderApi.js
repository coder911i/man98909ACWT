import BASE_URL from "../config";

// Places an order (Registered User or Guest). Backend computes prices
// server-side from real Product rows - the client only sends productId +
// quantity (+ optional selectedChoiceIds) per line item.
export const createOrder = async (payload, token) => {
  const response = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => ({}));

  return { ok: response.ok, status: response.status, ...result };
};

// Pushes a paid order to Shiprocket to create its shipment (Admin only).
export const createShipment = async (orderId, token) => {
  const response = await fetch(`${BASE_URL}/orders/${orderId}/shiprocket/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json().catch(() => ({}));

  return { ok: response.ok, status: response.status, ...result };
};

const authJson = async (path, method, token, body) => {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, ...result };
};

// Admin only: permanently delete one order. Its items, payment and tracking go with
// it, and the products it was holding are freed.
export const deleteOrder = (orderId, token) => authJson(`/orders/${orderId}`, "DELETE", token);

// Admin only: permanently delete several orders in one request (max 200).
export const deleteOrders = (orderIds, token) =>
  authJson("/orders/bulk-delete", "POST", token, { orderIds });

// Customer self-service, allowed until the order is dispatched.
export const cancelOrder = (orderId, reason, token) =>
  authJson(`/orders/${orderId}/cancel`, "POST", token, { reason });

export const updateOrderAddress = (orderId, address, token) =>
  authJson(`/orders/${orderId}/address`, "PUT", token, address);

// Allowed until the parcel is delivered. `date` is YYYY-MM-DD.
export const rescheduleOrder = (orderId, { date, note }, token) =>
  authJson(`/orders/${orderId}/reschedule`, "POST", token, { date, note });

/**
 * Downloads an order's PDF invoice. The endpoint answers with a binary stream,
 * so the blob is handed to the browser instead of being parsed as JSON.
 */
export const downloadInvoice = async (orderId, orderNumber, token) => {
  const response = await fetch(`${BASE_URL}/orders/${orderId}/invoice`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) return { ok: false, status: response.status };

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `invoice-${orderNumber || orderId}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return { ok: true, status: response.status };
};

/**
 * Downloads the sales report for a date range as CSV.
 * The endpoint answers with a text/csv stream, so the blob goes straight to the
 * browser rather than being parsed as JSON.
 */
export const exportOrdersCsv = async (token, { from = "", to = "" } = {}) => {
  const params = new URLSearchParams();
  if (from) params.append("from", from);
  if (to) params.append("to", to);

  const response = await fetch(`${BASE_URL}/orders/admin/export?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) return { ok: false, status: response.status };

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `orders-${from || "last-30-days"}-to-${to || "today"}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return { ok: true, status: response.status };
};

/**
 * Rebuilds the PayU form for an order whose payment never completed.
 * The server issues a fresh txnid, so the abandoned attempt cannot be replayed.
 */
export const retryOrderPayment = async (orderId, token) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/retry-payment`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, ...result };
  } catch {
    return { ok: false, status: 0 };
  }
};
