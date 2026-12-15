import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import AdminInventory from "./AdminInventory";
import { getInventory, updateInventory } from "../../api/inventoryApi";

jest.mock("../../api/inventoryApi", () => ({
  getInventory: jest.fn(),
  updateInventory: jest.fn(),
}));

const rows = [
  { id: "p1", name: "5 Mukhi Rudraksha", status: "active", stockQuantity: 12, category: { name: "Rudraksha" } },
  { id: "p2", name: "Rudraksha Bracelet", status: "active", stockQuantity: 3, category: { name: "Rudraksha" } },
  { id: "p3", name: "Shivling", status: "active", stockQuantity: 0, category: null },
];

const payload = {
  ok: true,
  status: 200,
  data: { items: rows, total: 3, lowStockThreshold: 5, summary: { low: 1, out: 1 } },
};

describe("AdminInventory", () => {
  beforeEach(() => {
    getInventory.mockResolvedValue(payload);
    updateInventory.mockResolvedValue({ ok: true, status: 200, data: { updated: [] } });
  });

  it("lists products with the low and out-of-stock summary", async () => {
    render(<AdminInventory token="t" />);

    expect(await screen.findByText("5 Mukhi Rudraksha")).toBeInTheDocument();
    expect(screen.getByText("1 low")).toBeInTheDocument();
    expect(screen.getByText("1 out of stock")).toBeInTheDocument();
    expect(screen.getByText(/Low means 5 or fewer units/)).toBeInTheDocument();
  });

  it("marks stock levels with the same thresholds the storefront uses", async () => {
    const { container } = render(<AdminInventory token="t" />);
    await screen.findByText("5 Mukhi Rudraksha");

    expect(container.querySelectorAll(".inv-stock--low")).toHaveLength(1);
    expect(container.querySelectorAll(".inv-stock--out")).toHaveLength(1);
  });

  it("keeps Save disabled until something changes, then sends only the edits", async () => {
    render(<AdminInventory token="t" />);
    await screen.findByText("5 Mukhi Rudraksha");

    const save = screen.getByRole("button", { name: /^Save$/ });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Set stock for Shivling"), { target: { value: "7" } });

    const saveNow = screen.getByRole("button", { name: /Save 1/ });
    expect(saveNow).toBeEnabled();

    fireEvent.click(saveNow);

    await waitFor(() => expect(updateInventory).toHaveBeenCalledTimes(1));
    expect(updateInventory).toHaveBeenCalledWith([{ id: "p3", stockQuantity: 7 }], "t");
  });

  it("surfaces a server error instead of pretending the save worked", async () => {
    updateInventory.mockResolvedValue({ ok: false, status: 404, message: "Unknown product id(s): p3" });

    render(<AdminInventory token="t" />);
    await screen.findByText("5 Mukhi Rudraksha");

    fireEvent.change(screen.getByLabelText("Set stock for Shivling"), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: /Save 1/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Unknown product id");
  });

  it("shows an empty state when the filter matches nothing", async () => {
    getInventory.mockResolvedValue({ ok: true, status: 200, data: { items: [], total: 0, lowStockThreshold: 5, summary: { low: 0, out: 0 } } });

    render(<AdminInventory token="t" />);
    expect(await screen.findByText("No products match this filter.")).toBeInTheDocument();
  });
});
