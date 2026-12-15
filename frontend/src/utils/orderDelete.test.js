import { buildDeleteConfirmMessage } from "./orderDelete";

const order = (over = {}) => ({ id: "o1", orderNumber: "AST-2026-00001", status: "pending", ...over });

describe("the delete confirmation wording", () => {
  it("names a single order and says what goes with it", () => {
    const msg = buildDeleteConfirmMessage([order()]);
    expect(msg).toContain("Permanently delete order AST-2026-00001?");
    expect(msg).toMatch(/items, payment record and tracking history/);
    expect(msg).toMatch(/frees the products it was holding/);
    expect(msg).toMatch(/cannot be undone/);
  });

  it("counts several orders instead of naming them", () => {
    const msg = buildDeleteConfirmMessage([order({ id: "a" }), order({ id: "b" }), order({ id: "c" })]);
    expect(msg).toContain("Permanently delete 3 orders?");
    expect(msg).toMatch(/frees the products they were holding/);
  });

  it("has no warnings for plain unpaid orders", () => {
    expect(buildDeleteConfirmMessage([order(), order({ id: "b" })])).not.toMatch(/Heads up/);
  });

  it("warns when a single order is paid or already on its way", () => {
    ["paid", "packed", "shipped", "delivered"].forEach((status) => {
      expect(buildDeleteConfirmMessage([order({ status })])).toContain("Heads up: this order is already paid or dispatched.");
    });
    expect(buildDeleteConfirmMessage([order({ shiprocketShipmentId: "SR1" })])).toMatch(/already paid or dispatched/);
  });

  it("says how many of several orders are paid or dispatched", () => {
    const msg = buildDeleteConfirmMessage([order({ id: "a", status: "paid" }), order({ id: "b" }), order({ id: "c", status: "shipped" })]);
    expect(msg).toContain("Heads up: 2 of these are already paid or dispatched.");
    expect(buildDeleteConfirmMessage([order({ id: "a", status: "paid" }), order({ id: "b" })])).toContain("1 of these is already paid or dispatched.");
  });

  it("warns that deleting a cancelled order loses the record of a refund still owed", () => {
    expect(buildDeleteConfirmMessage([order({ status: "cancelled", refundRequired: true })])).toContain("a refund is still due to this customer");
    const many = buildDeleteConfirmMessage([order({ id: "a", status: "cancelled", refundRequired: true }), order({ id: "b" })]);
    expect(many).toContain("1 of these still has a refund due to the customer.");
  });

  it("does not warn about cancelled orders with nothing owed", () => {
    expect(buildDeleteConfirmMessage([order({ status: "cancelled" })])).not.toMatch(/Heads up/);
  });
});
