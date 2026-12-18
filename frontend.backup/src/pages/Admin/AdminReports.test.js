import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminReports from "./AdminReports";
import { exportOrdersCsv } from "../../api/orderApi";
import {
  exportConsultationsCsv,
  exportCouponsCsv,
  exportCustomersCsv,
  exportProductsCsv,
} from "../../api/reportsApi";

jest.mock("../../api/orderApi", () => ({ exportOrdersCsv: jest.fn() }));
jest.mock("../../api/reportsApi", () => ({
  exportProductsCsv: jest.fn(),
  exportCustomersCsv: jest.fn(),
  exportCouponsCsv: jest.fn(),
  exportConsultationsCsv: jest.fn(),
}));

describe("AdminReports", () => {
  beforeEach(() => {
    exportOrdersCsv.mockResolvedValue({ ok: true });
    exportProductsCsv.mockResolvedValue({ ok: true });
    exportCustomersCsv.mockResolvedValue({ ok: true });
    exportCouponsCsv.mockResolvedValue({ ok: true });
    exportConsultationsCsv.mockResolvedValue({ ok: true });
  });

  it("offers every report the PRD names", () => {
    render(<AdminReports token="t" />);

    ["Sales", "Products", "Customers", "Coupons", "Consultations"].forEach((name) => {
      expect(screen.getByText(name)).toBeInTheDocument();
    });
    expect(screen.getAllByRole("button", { name: /download csv/i })).toHaveLength(5);
  });

  it("passes the chosen date range to the sales report", async () => {
    render(<AdminReports token="t" />);

    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-15" } });

    const salesRow = screen.getByText("Sales").closest("li");
    fireEvent.click(salesRow.querySelector("button"));

    await waitFor(() =>
      expect(exportOrdersCsv).toHaveBeenCalledWith("t", { from: "2026-12-01", to: "2026-12-15" })
    );
  });

  it("downloads the customers report without a date range", async () => {
    render(<AdminReports token="t" />);

    const row = screen.getByText("Customers").closest("li");
    fireEvent.click(row.querySelector("button"));

    await waitFor(() => expect(exportCustomersCsv).toHaveBeenCalledWith("t"));
  });

  it("says so when a report fails instead of pretending it worked", async () => {
    exportCouponsCsv.mockResolvedValue({ ok: false, status: 500 });

    render(<AdminReports token="t" />);
    const row = screen.getByText("Coupons").closest("li");
    fireEvent.click(row.querySelector("button"));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not build the coupons report/i);
  });

  it("confirms a successful download", async () => {
    render(<AdminReports token="t" />);

    const row = screen.getByText("Products").closest("li");
    fireEvent.click(row.querySelector("button"));

    // Assert the confirmation text rather than "the first role=status on the page".
    // AdminKpi now renders a branded Loader while its own data is in flight, and a
    // Loader is also a live region - so "any status" is ambiguous. The user-visible
    // behaviour being tested is that the download confirmation appears.
    expect(await screen.findByText(/products report downloaded/i)).toBeInTheDocument();
  });
});
