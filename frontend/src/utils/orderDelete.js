// Wording for the "are you sure?" box shown before the admin deletes orders.
// Deleting is permanent, so the box also flags the orders where that matters:
// ones the customer has already paid for or that are on their way, and
// cancelled ones that still owe the customer a refund (the order is the only
// record of that refund).

const DISPATCHED = ["packed", "shipped", "delivered"];

const isPaidOrDispatched = (order) =>
  order.status === "paid" ||
  DISPATCHED.includes(order.status) ||
  Boolean(order.shiprocketShipmentId);

export const buildDeleteConfirmMessage = (orders) => {
  const count = orders.length;
  const subject = count === 1 ? `order ${orders[0].orderNumber}` : `${count} orders`;

  const lines = [
    `Permanently delete ${subject}?`,
    "",
    `This also removes ${count === 1 ? "its" : "their"} items, payment record and tracking history, and frees the products ${count === 1 ? "it was" : "they were"} holding. It cannot be undone.`,
  ];

  const live = orders.filter(isPaidOrDispatched).length;
  if (live > 0) {
    lines.push(
      "",
      count === 1
        ? "Heads up: this order is already paid or dispatched."
        : `Heads up: ${live} of these ${live === 1 ? "is" : "are"} already paid or dispatched.`,
    );
  }

  const refunds = orders.filter((o) => o.refundRequired).length;
  if (refunds > 0) {
    lines.push(
      "",
      count === 1
        ? "Heads up: a refund is still due to this customer."
        : `Heads up: ${refunds} of these still ${refunds === 1 ? "has a refund" : "have refunds"} due to the customer.`,
    );
  }

  return lines.join("\n");
};
