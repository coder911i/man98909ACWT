import React, { useCallback, useEffect, useState } from "react";
import { getAuditLog } from "../../api/auditApi";
import "./AdminAudit.css";
import Loader from "../../components/Loader/Loader";

// The actions the application actually writes today. Anything new must be added
// here too, otherwise the filter silently hides it.
const ACTIONS = [
  { id: "", label: "All actions" },
  { id: "inventory.adjust", label: "Inventory adjusted" },
  { id: "orders.export", label: "Sales report exported" },
  { id: "return.restock", label: "Return restocked" },
  { id: "order.refund_recorded", label: "Refund recorded" },
];

const formatWhen = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const summarise = (metadata) => {
  if (!metadata) return "—";
  if (metadata.changes && Array.isArray(metadata.changes)) {
    return `${metadata.changes.length} product${metadata.changes.length === 1 ? "" : "s"} changed`;
  }
  if (metadata.rowCount !== undefined) return `${metadata.rowCount} rows exported`;
  if (metadata.note) return metadata.note;
  const keys = Object.keys(metadata);
  return keys.length ? keys.join(", ") : "—";
};

/**
 * Audit trail viewer.
 *
 * Read-only: rows are written by the application as a side effect of the action
 * they describe, and the backend has no route to create or edit one.
 */
const AdminAudit = ({ token }) => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const limit = 50;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await getAuditLog(token, { action, page, limit });
    if (result.ok) {
      setRows(result.data.items || []);
      setTotal(result.data.total || 0);
    } else {
      setError(result.message || "Could not load the audit trail.");
    }
    setLoading(false);
  }, [token, action, page]);

  useEffect(() => {
    load();
  }, [load]);

  const pages = Math.max(Math.ceil(total / limit), 1);

  return (
    <section className="admin-audit">
      <p className="aa-lede">
        Every privileged action the system records. These rows cannot be edited or deleted —
        the API is read-only.
      </p>

      <div className="aa-filters">
        <select
          className="aa-select"
          value={action}
          aria-label="Filter by action"
          onChange={(event) => {
            setAction(event.target.value);
            setPage(1);
          }}
        >
          {ACTIONS.map((option) => (
            <option key={option.id || "all"} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="aa-count">{total} entries</span>
      </div>

      {error && <p className="aa-error" role="alert">{error}</p>}

      {loading ? (
        <Loader label="Loading the audit trail..." />
      ) : rows.length === 0 ? (
        <p className="aa-muted">No entries match this filter.</p>
      ) : (
        <div className="aa-table-wrap">
          <table className="aa-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Actor</th>
                <th scope="col">Action</th>
                <th scope="col">Entity</th>
                <th scope="col">Detail</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatWhen(row.createdAt)}</td>
                  <td>{row.actorEmail || row.actorId || "—"}</td>
                  <td><code className="aa-action">{row.action}</code></td>
                  <td>{row.entityType}{row.entityId ? ` · ${row.entityId.slice(0, 8)}` : ""}</td>
                  <td>{summarise(row.metadata)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="aa-pager">
          <button
            type="button"
            className="aa-page-btn"
            onClick={() => setPage((current) => Math.max(current - 1, 1))}
            disabled={page <= 1}
          >
            Previous
          </button>
          <span className="aa-page-label">Page {page} of {pages}</span>
          <button
            type="button"
            className="aa-page-btn"
            onClick={() => setPage((current) => Math.min(current + 1, pages))}
            disabled={page >= pages}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
};

export default AdminAudit;
