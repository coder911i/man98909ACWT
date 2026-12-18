import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminAudit from "./AdminAudit";
import { getAuditLog } from "../../api/auditApi";

jest.mock("../../api/auditApi", () => ({ getAuditLog: jest.fn() }));

const row = (overrides = {}) => ({
  id: "a1",
  createdAt: "2026-12-10T10:00:00Z",
  actorEmail: "admin@example.com",
  action: "inventory.adjust",
  entityType: "product",
  entityId: "p1-abcdefgh",
  metadata: { count: 2, changes: [{}, {}] },
  ...overrides,
});

describe("AdminAudit", () => {
  beforeEach(() => {
    getAuditLog.mockResolvedValue({ ok: true, data: { items: [row()], total: 1 } });
  });

  it("lists an entry with actor, action and a readable detail", async () => {
    render(<AdminAudit token="t" />);

    expect(await screen.findByText("admin@example.com")).toBeInTheDocument();
    expect(screen.getByText("inventory.adjust")).toBeInTheDocument();
    expect(screen.getByText("2 products changed")).toBeInTheDocument();
    expect(screen.getByText(/1 entries/)).toBeInTheDocument();
  });

  it("says the trail is read-only", async () => {
    render(<AdminAudit token="t" />);
    await screen.findByText("admin@example.com");
    expect(screen.getByText(/cannot be edited or deleted/i)).toBeInTheDocument();
  });

  it("filters by action and resets to the first page", async () => {
    render(<AdminAudit token="t" />);
    await screen.findByText("admin@example.com");

    fireEvent.change(screen.getByLabelText(/filter by action/i), {
      target: { value: "orders.export" },
    });

    await waitFor(() =>
      expect(getAuditLog).toHaveBeenLastCalledWith("t", { action: "orders.export", page: 1, limit: 50 })
    );
  });

  it("describes an export by its row count", async () => {
    getAuditLog.mockResolvedValue({
      ok: true,
      data: { items: [row({ action: "orders.export", metadata: { rowCount: 42 } })], total: 1 },
    });
    render(<AdminAudit token="t" />);
    expect(await screen.findByText("42 rows exported")).toBeInTheDocument();
  });

  it("shows an empty state and a load error", async () => {
    getAuditLog.mockResolvedValue({ ok: true, data: { items: [], total: 0 } });
    const { unmount } = render(<AdminAudit token="t" />);
    expect(await screen.findByText(/no entries match/i)).toBeInTheDocument();
    unmount();

    getAuditLog.mockResolvedValue({ ok: false, message: "Could not load the audit trail." });
    render(<AdminAudit token="t" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);
  });
});
