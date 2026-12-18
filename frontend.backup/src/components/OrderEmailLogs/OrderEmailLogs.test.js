import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import OrderEmailLogs from "./OrderEmailLogs";

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

describe("OrderEmailLogs", () => {
  afterEach(() => delete global.fetch);

  it("does not call the API until it is opened", () => {
    mockFetch({ data: { emailLogs: [] } });
    render(<OrderEmailLogs orderId="o1" token="t" />);

    expect(global.fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /emails sent/i })).toBeInTheDocument();
  });

  it("lists what was emailed to the customer", async () => {
    mockFetch({
      data: {
        emailLogs: [
          { id: "e1", subject: "Your order is confirmed", to: "asha@example.com", status: "sent", createdAt: "2026-12-10T10:00:00Z" },
        ],
      },
    });

    render(<OrderEmailLogs orderId="o1" token="t" />);
    fireEvent.click(screen.getByRole("button", { name: /emails sent/i }));

    expect(await screen.findByText("Your order is confirmed")).toBeInTheDocument();
    expect(screen.getByText(/asha@example.com/)).toBeInTheDocument();
    expect(global.fetch.mock.calls[0][0]).toContain("/orders/o1/email-logs");
  });

  it("says plainly when nothing was sent", async () => {
    mockFetch({ data: { emailLogs: [] } });

    render(<OrderEmailLogs orderId="o1" token="t" />);
    fireEvent.click(screen.getByRole("button", { name: /emails sent/i }));

    expect(await screen.findByText(/no email has been sent/i)).toBeInTheDocument();
  });

  it("surfaces a failure instead of showing an empty list", async () => {
    mockFetch({}, false);

    render(<OrderEmailLogs orderId="o1" token="t" />);
    fireEvent.click(screen.getByRole("button", { name: /emails sent/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);
  });

  it("closes again on a second click", async () => {
    mockFetch({ data: { emailLogs: [] } });

    render(<OrderEmailLogs orderId="o1" token="t" />);
    const toggle = screen.getByRole("button", { name: /emails sent/i });
    fireEvent.click(toggle);

    await screen.findByText(/no email has been sent/i);
    fireEvent.click(screen.getByRole("button", { name: /hide emails/i }));

    await waitFor(() => expect(screen.queryByText(/no email has been sent/i)).not.toBeInTheDocument());
  });
});
