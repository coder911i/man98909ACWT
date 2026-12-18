import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminReturns from "./AdminReturns";
import { getAllReturns, decideReturn } from "../../api/returnsApi";

jest.mock("../../api/returnsApi", () => ({
  getAllReturns: jest.fn(),
  decideReturn: jest.fn(),
}));

const pending = {
  id: "r1",
  status: "requested",
  reason: "The bead arrived cracked in two",
  createdAt: "2026-12-10T10:00:00Z",
};

describe("AdminReturns", () => {
  beforeEach(() => {
    getAllReturns.mockResolvedValue({ ok: true, data: { requests: [pending] } });
    decideReturn.mockResolvedValue({ ok: true, data: {} });
  });

  it("lists a pending request with its reason", async () => {
    render(<AdminReturns token="t" />);
    expect(await screen.findByText(/bead arrived cracked/i)).toBeInTheDocument();
    expect(screen.getByText("requested")).toBeInTheDocument();
  });

  it("shows an empty state when the queue is clear", async () => {
    getAllReturns.mockResolvedValue({ ok: true, data: { requests: [] } });
    render(<AdminReturns token="t" />);
    expect(await screen.findByText(/no return requests in this view/i)).toBeInTheDocument();
  });

  it("approves with a note and says stock was restored", async () => {
    render(<AdminReturns token="t" />);
    await screen.findByText(/bead arrived cracked/i);

    fireEvent.change(screen.getByLabelText(/decision note for r1/i), {
      target: { value: "Verified the damage photo" },
    });
    fireEvent.click(screen.getByRole("button", { name: /approve/i }));

    await waitFor(() => expect(decideReturn).toHaveBeenCalledTimes(1));
    expect(decideReturn).toHaveBeenCalledWith("r1", { status: "approved", note: "Verified the damage photo" }, "t");
    expect(await screen.findByRole("status")).toHaveTextContent(/stock restored/i);
  });

  it("rejects without claiming stock moved", async () => {
    render(<AdminReturns token="t" />);
    await screen.findByText(/bead arrived cracked/i);

    fireEvent.click(screen.getByRole("button", { name: /reject/i }));

    await waitFor(() => expect(decideReturn).toHaveBeenCalledWith("r1", { status: "rejected", note: "" }, "t"));
    expect(await screen.findByRole("status")).toHaveTextContent(/rejected/i);
  });

  it("shows the server's refusal instead of pretending it worked", async () => {
    decideReturn.mockResolvedValue({ ok: false, message: 'Cannot move a return from "rejected" to "approved"' });

    render(<AdminReturns token="t" />);
    await screen.findByText(/bead arrived cracked/i);
    fireEvent.click(screen.getByRole("button", { name: /approve/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot move a return/i);
  });

  it("does not show decision buttons for an already-decided request", async () => {
    getAllReturns.mockResolvedValue({
      ok: true,
      data: { requests: [{ ...pending, status: "restocked" }] },
    });

    render(<AdminReturns token="t" />);
    await screen.findByText(/bead arrived cracked/i);

    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
  });
});
