import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminRefunds from "./AdminRefunds";
import { getRefundQueue, markRefunded } from "../../api/refundsApi";

jest.mock("../../api/refundsApi", () => ({
  getRefundQueue: jest.fn(),
  markRefunded: jest.fn(),
}));

const order = {
  id: "o1",
  orderNumber: "ORD-1001",
  total: 1160,
  status: "cancelled",
  paymentMethod: "payu",
  createdAt: "2026-12-10T10:00:00Z",
  user: { email: "asha@example.com" },
};

describe("AdminRefunds", () => {
  beforeEach(() => {
    getRefundQueue.mockResolvedValue({ ok: true, data: { orders: [order] } });
    markRefunded.mockResolvedValue({ ok: true, data: {} });
  });

  it("lists orders waiting for their money back", async () => {
    render(<AdminRefunds token="t" />);
    expect(await screen.findByText("ORD-1001")).toBeInTheDocument();
    expect(screen.getByText(/₹1,160\.00/)).toBeInTheDocument();
  });

  it("says plainly that this screen does not move money", async () => {
    render(<AdminRefunds token="t" />);
    await screen.findByText("ORD-1001");
    expect(screen.getByText(/does not move money itself/i)).toBeInTheDocument();
  });

  it("records a refund with its reference", async () => {
    render(<AdminRefunds token="t" />);
    await screen.findByText("ORD-1001");

    fireEvent.change(screen.getByLabelText(/refund reference for ORD-1001/i), {
      target: { value: "NEFT UTR 4471" },
    });
    fireEvent.click(screen.getByRole("button", { name: /mark refunded/i }));

    await waitFor(() => expect(markRefunded).toHaveBeenCalledWith("o1", "NEFT UTR 4471", "t"));
    expect(await screen.findByRole("status")).toHaveTextContent(/refund recorded/i);
  });

  it("shows an empty state when nothing is pending", async () => {
    getRefundQueue.mockResolvedValue({ ok: true, data: { orders: [] } });
    render(<AdminRefunds token="t" />);
    expect(await screen.findByText(/nothing is waiting for a refund/i)).toBeInTheDocument();
  });

  it("surfaces the server's refusal", async () => {
    markRefunded.mockResolvedValue({ ok: false, message: "This order is not awaiting a refund" });
    render(<AdminRefunds token="t" />);
    await screen.findByText("ORD-1001");
    fireEvent.click(screen.getByRole("button", { name: /mark refunded/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/not awaiting a refund/i);
  });
});
