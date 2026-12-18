import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ConsultationHistory from "./ConsultationHistory";
import { getMyBookings } from "../../api/consultationApi";

jest.mock("../../api/consultationApi", () => ({ getMyBookings: jest.fn() }));

const booking = (overrides = {}) => ({
  id: "b1",
  slotStart: "2026-12-20T10:00:00Z",
  status: "paid",
  amount: 1500,
  service: { title: "Kundli reading" },
  consultant: { name: "Pt. Sharma" },
  ...overrides,
});

describe("ConsultationHistory", () => {
  beforeEach(() => {
    getMyBookings.mockResolvedValue({ ok: true, data: { upcoming: [], past: [] } });
  });

  it("asks for a token before calling the API", () => {
    render(<ConsultationHistory token={null} />);
    expect(getMyBookings).not.toHaveBeenCalled();
    expect(screen.getByText(/no upcoming consultations/i)).toBeInTheDocument();
  });

  it("separates upcoming from past", async () => {
    getMyBookings.mockResolvedValue({
      ok: true,
      data: {
        upcoming: [booking({ id: "b1", service: { title: "Kundli reading" } })],
        past: [booking({ id: "b2", status: "completed", service: { title: "Numerology" } })],
      },
    });

    render(<ConsultationHistory token="t" />);

    expect(await screen.findByText("Kundli reading")).toBeInTheDocument();
    expect(screen.getByText("Numerology")).toBeInTheDocument();
    // Both bookings share the consultant, so this legitimately appears twice.
    expect(screen.getAllByText(/with Pt. Sharma/).length).toBe(2);
  });

  it("shows the price and a readable status", async () => {
    getMyBookings.mockResolvedValue({
      ok: true,
      data: { upcoming: [booking({ status: "pending_payment" })], past: [] },
    });

    render(<ConsultationHistory token="t" />);

    expect(await screen.findByText(/pending payment/)).toBeInTheDocument();
    expect(screen.getByText("₹1,500")).toBeInTheDocument();
  });

  it("offers a retry when the request fails", async () => {
    getMyBookings.mockResolvedValue({ ok: false, message: "Could not load your consultations." });

    render(<ConsultationHistory token="t" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(getMyBookings).toHaveBeenCalledTimes(2));
  });

  it("says so when there is nothing in either list", async () => {
    render(<ConsultationHistory token="t" />);
    expect(await screen.findByText(/no upcoming consultations/i)).toBeInTheDocument();
    expect(screen.getByText(/no past consultations yet/i)).toBeInTheDocument();
  });
});
