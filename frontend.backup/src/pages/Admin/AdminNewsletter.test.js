import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminNewsletter from "./AdminNewsletter";
import { adminGetSubscribers, adminUnsubscribe } from "../../api/newsletterApi";

jest.mock("../../api/newsletterApi", () => ({
  adminGetSubscribers: jest.fn(),
  adminUnsubscribe: jest.fn(),
}));

const subscriber = (overrides = {}) => ({
  id: "s1",
  email: "asha@example.com",
  isActive: true,
  createdAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("AdminNewsletter", () => {
  beforeEach(() => {
    adminGetSubscribers.mockResolvedValue({
      ok: true,
      data: { subscribers: [subscriber()], total: 1 },
    });
    adminUnsubscribe.mockResolvedValue({ ok: true, data: {} });
  });

  it("lists subscribers with the total", async () => {
    render(<AdminNewsletter token="t" />);

    expect(await screen.findByText("asha@example.com")).toBeInTheDocument();
    expect(screen.getByText("1 total")).toBeInTheDocument();
  });

  it("removes a subscriber and says so", async () => {
    render(<AdminNewsletter token="t" />);
    await screen.findByText("asha@example.com");

    fireEvent.click(screen.getByRole("button", { name: /unsubscribe/i }));

    await waitFor(() => expect(adminUnsubscribe).toHaveBeenCalledWith("s1", "t"));
    expect(await screen.findByRole("status")).toHaveTextContent(/removed from the list/i);
  });

  it("does not offer to unsubscribe someone already gone", async () => {
    adminGetSubscribers.mockResolvedValue({
      ok: true,
      data: { subscribers: [subscriber({ isActive: false })], total: 1 },
    });

    render(<AdminNewsletter token="t" />);
    await screen.findByText("asha@example.com");

    const button = screen.getByRole("button", { name: /unsubscribed/i });
    expect(button).toBeDisabled();
  });

  it("shows an empty state", async () => {
    adminGetSubscribers.mockResolvedValue({ ok: true, data: { subscribers: [], total: 0 } });
    render(<AdminNewsletter token="t" />);

    expect(await screen.findByText(/no one has subscribed yet/i)).toBeInTheDocument();
  });

  it("surfaces a failure instead of pretending it worked", async () => {
    adminUnsubscribe.mockResolvedValue({ ok: false, message: "Could not remove the subscriber." });

    render(<AdminNewsletter token="t" />);
    await screen.findByText("asha@example.com");

    fireEvent.click(screen.getByRole("button", { name: /unsubscribe/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not remove/i);
  });
});
