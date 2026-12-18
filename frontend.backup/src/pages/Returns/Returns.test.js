import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Returns from "./Returns";
import { createReturn, getMyReturns } from "../../api/returnsApi";

jest.mock("../../api/returnsApi", () => ({
  createReturn: jest.fn(),
  getMyReturns: jest.fn(),
}));

const mockUseAuth = jest.fn();
jest.mock("../../context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

const request = (overrides = {}) => ({
  id: "r1",
  status: "requested",
  reason: "The bead arrived cracked in two",
  createdAt: "2026-12-10T10:00:00Z",
  ...overrides,
});

describe("Returns (customer)", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ accessToken: "t" });
    getMyReturns.mockResolvedValue({ ok: true, data: { requests: [] } });
    createReturn.mockResolvedValue({ ok: true, data: { request: request() } });
  });

  it("asks a signed-out visitor to sign in", async () => {
    mockUseAuth.mockReturnValue({ accessToken: null });
    render(<MemoryRouter><Returns /></MemoryRouter>);
    expect(await screen.findByText(/sign in to request a return/i)).toBeInTheDocument();
  });

  it("states the published window and timelines", async () => {
    render(<MemoryRouter><Returns /></MemoryRouter>);
    expect(await screen.findByText(/within 7 days of delivery/i)).toBeInTheDocument();
    expect(screen.getByText(/5–7 working days/i)).toBeInTheDocument();
  });

  it("shows an empty state when nothing has been requested", async () => {
    render(<MemoryRouter><Returns /></MemoryRouter>);
    expect(await screen.findByText(/have not requested a return yet/i)).toBeInTheDocument();
  });

  it("rejects a reason that is too short before calling the API", async () => {
    render(<MemoryRouter><Returns /></MemoryRouter>);
    await screen.findByText(/have not requested a return yet/i);

    fireEvent.change(screen.getByLabelText(/order number/i), { target: { value: "ORD-1" } });
    fireEvent.change(screen.getByLabelText(/what went wrong/i), { target: { value: "bad" } });
    fireEvent.click(screen.getByRole("button", { name: /submit request/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/at least 10 characters/i);
    expect(createReturn).not.toHaveBeenCalled();
  });

  it("submits a valid request and reloads the list", async () => {
    render(<MemoryRouter><Returns /></MemoryRouter>);
    await screen.findByText(/have not requested a return yet/i);

    fireEvent.change(screen.getByLabelText(/order number/i), { target: { value: "ORD-1" } });
    fireEvent.change(screen.getByLabelText(/what went wrong/i), {
      target: { value: "The bead arrived cracked in two" },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit request/i }));

    await waitFor(() => expect(createReturn).toHaveBeenCalledTimes(1));
    expect(createReturn).toHaveBeenCalledWith(
      { orderId: "ORD-1", reason: "The bead arrived cracked in two" },
      "t"
    );
    expect(await screen.findByRole("status")).toHaveTextContent(/has been submitted/i);
  });

  it("surfaces the server's reason instead of a generic failure", async () => {
    createReturn.mockResolvedValue({ ok: false, message: "The 7-day return window closed 3 day(s) ago." });

    render(<MemoryRouter><Returns /></MemoryRouter>);
    await screen.findByText(/have not requested a return yet/i);

    fireEvent.change(screen.getByLabelText(/order number/i), { target: { value: "ORD-1" } });
    fireEvent.change(screen.getByLabelText(/what went wrong/i), {
      target: { value: "I changed my mind about this" },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit request/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/7-day return window closed/i);
  });

  it("lists an existing request with its status and timeline", async () => {
    getMyReturns.mockResolvedValue({
      ok: true,
      data: { requests: [request({ status: "restocked", decisionNote: "Verified the damage photo" })] },
    });

    render(<MemoryRouter><Returns /></MemoryRouter>);

    expect(await screen.findByText(/refund in progress/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified the damage photo/)).toBeInTheDocument();
    // The timeline appears in the lede as well, so scope to the list item.
    expect(screen.getAllByText(/10–12 working days/i).length).toBeGreaterThan(1);
  });

  it("offers a retry when the list fails to load", async () => {
    getMyReturns.mockResolvedValue({ ok: false, message: "Could not load your return requests." });

    render(<MemoryRouter><Returns /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(getMyReturns).toHaveBeenCalledTimes(2));
  });
});
