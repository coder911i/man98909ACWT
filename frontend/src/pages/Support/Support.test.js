import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Support from "./Support";
import { createTicket, getMyTickets, replyToTicket } from "../../api/supportApi";

jest.mock("../../api/supportApi", () => ({
  createTicket: jest.fn(),
  getMyTickets: jest.fn(),
  replyToTicket: jest.fn(),
}));

const mockUseAuth = jest.fn();
jest.mock("../../context/AuthContext", () => ({ useAuth: () => mockUseAuth() }));

describe("Support (customer)", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ accessToken: null });
    getMyTickets.mockResolvedValue({ ok: true, data: { tickets: [] } });
    createTicket.mockResolvedValue({ ok: true, data: { ticket: { id: "t1" } } });
  });

  it("lets a guest raise a ticket, asking only for an email", async () => {
    render(<MemoryRouter><Support /></MemoryRouter>);

    // The footer also has an email field now, so scope to the support form.
    const page = document.querySelector(".support-page");
    const emailField = within(page).getByLabelText(/your email/i);
    expect(emailField).toBeInTheDocument();
    fireEvent.change(emailField, { target: { value: "guest@example.com" } });
    fireEvent.change(screen.getByLabelText(/subject/i), { target: { value: "Order never arrived" } });
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: "It has been three weeks since dispatch." },
    });
    fireEvent.click(screen.getByRole("button", { name: /raise ticket/i }));

    await waitFor(() => expect(createTicket).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("status")).toHaveTextContent(/ticket raised/i);
  });

  it("rejects a guest without a valid email before calling the API", async () => {
    render(<MemoryRouter><Support /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText(/subject/i), { target: { value: "Order never arrived" } });
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: "It has been three weeks since dispatch." },
    });
    fireEvent.click(screen.getByRole("button", { name: /raise ticket/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/valid email/i);
    expect(createTicket).not.toHaveBeenCalled();
  });

  it("shows the published WhatsApp link from the shared constant", async () => {
    render(<MemoryRouter><Support /></MemoryRouter>);
    // The footer carries a WhatsApp link too; the support page's own link is the
    // one this test is about.
    const link = within(document.querySelector(".support-page")).getByRole("link", { name: /whatsapp/i });
    expect(link.getAttribute("href")).toContain("wa.me/917351519573");
  });

  it("lists a signed-in customer's tickets with their thread", async () => {
    mockUseAuth.mockReturnValue({ accessToken: "t" });
    getMyTickets.mockResolvedValue({
      ok: true,
      data: {
        tickets: [
          {
            id: "t1",
            subject: "Order never arrived",
            status: "pending",
            messages: [
              { id: "m1", authorRole: "customer", body: "Still waiting.", createdAt: "2026-12-10T10:00:00Z" },
              { id: "m2", authorRole: "admin", body: "Replacement dispatched.", createdAt: "2026-12-11T10:00:00Z" },
            ],
          },
        ],
      },
    });

    render(<MemoryRouter><Support /></MemoryRouter>);

    expect(await screen.findByText("Order never arrived")).toBeInTheDocument();
    expect(screen.getByText("Still waiting.")).toBeInTheDocument();
    expect(screen.getByText("Replacement dispatched.")).toBeInTheDocument();
    expect(screen.getByText(/awaiting your reply/i)).toBeInTheDocument();
  });

  it("hides the reply box on a closed ticket", async () => {
    mockUseAuth.mockReturnValue({ accessToken: "t" });
    getMyTickets.mockResolvedValue({
      ok: true,
      data: { tickets: [{ id: "t1", subject: "Done", status: "closed", messages: [] }] },
    });

    render(<MemoryRouter><Support /></MemoryRouter>);
    await screen.findByText("Done");
    expect(screen.queryByLabelText(/reply to done/i)).not.toBeInTheDocument();
  });
});
