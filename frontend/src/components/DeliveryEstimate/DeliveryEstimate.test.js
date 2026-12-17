import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DeliveryEstimate from "./DeliveryEstimate";

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

describe("DeliveryEstimate", () => {
  afterEach(() => delete global.fetch);

  it("rejects a PIN that is not six digits before calling the API", async () => {
    mockFetch({ data: {} });
    render(<DeliveryEstimate />);

    fireEvent.change(screen.getByLabelText(/check your pin code/i), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: /check/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/6-digit pin/i);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("shows the delivery window the server returns", async () => {
    mockFetch({
      data: {
        serviceable: true,
        deliveryFrom: "2026-12-18T00:00:00Z",
        deliveryTo: "2026-12-20T00:00:00Z",
      },
    });

    render(<DeliveryEstimate />);
    fireEvent.change(screen.getByLabelText(/check your pin code/i), { target: { value: "251001" } });
    fireEvent.click(screen.getByRole("button", { name: /check/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/delivered between/i);
    expect(global.fetch.mock.calls[0][0]).toContain("/settings/pincode/251001");
  });

  it("says plainly when the PIN is not serviceable, using the server's reason", async () => {
    mockFetch({ data: { serviceable: false, reason: "We do not deliver to this PIN yet." } });

    render(<DeliveryEstimate />);
    fireEvent.change(screen.getByLabelText(/check your pin code/i), { target: { value: "999999" } });
    fireEvent.click(screen.getByRole("button", { name: /check/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/do not deliver/i);
  });

  it("surfaces a failure instead of pretending the PIN is fine", async () => {
    mockFetch({}, false);

    render(<DeliveryEstimate />);
    fireEvent.change(screen.getByLabelText(/check your pin code/i), { target: { value: "251001" } });
    fireEvent.click(screen.getByRole("button", { name: /check/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not check/i);
  });

  it("keeps only digits in the field", async () => {
    mockFetch({ data: {} });
    render(<DeliveryEstimate />);

    const input = screen.getByLabelText(/check your pin code/i);
    fireEvent.change(input, { target: { value: "25a1b001" } });

    await waitFor(() => expect(input.value).toBe("251001"));
  });
});
