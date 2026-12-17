import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminSupport from "./AdminSupport";
import { getAllTickets, replyToTicket, setTicketStatus } from "../../api/supportApi";

jest.mock("../../api/supportApi", () => ({
  getAllTickets: jest.fn(),
  replyToTicket: jest.fn(),
  setTicketStatus: jest.fn(),
}));

const ticket = {
  id: "t1",
  subject: "Order never arrived",
  status: "open",
  email: "guest@example.com",
  createdAt: "2026-12-10T10:00:00Z",
  messages: [{ id: "m1", authorRole: "customer", body: "Still waiting.", createdAt: "2026-12-10T10:00:00Z" }],
};

describe("AdminSupport", () => {
  beforeEach(() => {
    getAllTickets.mockResolvedValue({ ok: true, data: { tickets: [ticket] } });
    replyToTicket.mockResolvedValue({ ok: true, data: {} });
    setTicketStatus.mockResolvedValue({ ok: true, data: {} });
  });

  it("lists a ticket with its thread and customer", async () => {
    render(<AdminSupport token="t" />);
    expect(await screen.findByText("Order never arrived")).toBeInTheDocument();
    expect(screen.getByText("Still waiting.")).toBeInTheDocument();
    // The address appears in the meta line and again beside the customer message.
    expect(screen.getAllByText(/guest@example\.com/).length).toBeGreaterThan(0);
  });

  it("replies and says the ticket is now awaiting the customer", async () => {
    render(<AdminSupport token="t" />);
    await screen.findByText("Order never arrived");

    fireEvent.change(screen.getByLabelText(/reply to order never arrived/i), {
      target: { value: "Replacement dispatched today." },
    });
    fireEvent.click(screen.getByRole("button", { name: /^send$/i }));

    await waitFor(() => expect(replyToTicket).toHaveBeenCalledWith("t1", "Replacement dispatched today.", "t"));
    expect(await screen.findByRole("status")).toHaveTextContent(/awaiting the customer/i);
  });

  it("resolves and closes", async () => {
    render(<AdminSupport token="t" />);
    await screen.findByText("Order never arrived");

    fireEvent.click(screen.getByRole("button", { name: /resolve/i }));
    await waitFor(() => expect(setTicketStatus).toHaveBeenCalledWith("t1", "resolved", "t"));

    // The buttons are disabled while the request is in flight; wait for the
    // reload to finish before clicking the next action.
    await screen.findByText(/ticket marked resolved/i);

    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    await waitFor(() => expect(setTicketStatus).toHaveBeenCalledWith("t1", "closed", "t"));
  });

  it("hides the actions on a closed ticket", async () => {
    getAllTickets.mockResolvedValue({ ok: true, data: { tickets: [{ ...ticket, status: "closed" }] } });
    render(<AdminSupport token="t" />);
    await screen.findByText("Order never arrived");
    expect(screen.queryByRole("button", { name: /resolve/i })).not.toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    getAllTickets.mockResolvedValue({ ok: true, data: { tickets: [] } });
    render(<AdminSupport token="t" />);
    expect(await screen.findByText(/no tickets in this view/i)).toBeInTheDocument();
  });
});
