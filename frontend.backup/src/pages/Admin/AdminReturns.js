import React, { useCallback, useEffect, useState } from "react";
import { getAllReturns, decideReturn } from "../../api/returnsApi";
import "./AdminReturns.css";
import Loader from "../../components/Loader/Loader";

const FILTERS = [
  { id: "", label: "All" },
  { id: "requested", label: "Awaiting review" },
  { id: "restocked", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Admin returns queue.
 *
 * Approving restores stock through the server's audited inventory transaction and
 * flags the order for a refund — the refund itself is manual, because the
 * repository has no PayU refund API. This screen never claims money moved.
 */
const AdminReturns = ({ token }) => {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await getAllReturns(token, filter);
    if (result.ok) setRequests(result.data.requests || []);
    else setError(result.message || "Could not load return requests.");
    setLoading(false);
  }, [token, filter]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (request, status) => {
    setBusyId(request.id);
    setError("");
    setNotice("");

    const result = await decideReturn(request.id, { status, note: notes[request.id] || "" }, token);
    setBusyId("");

    if (result.ok) {
      setNotice(
        status === "approved"
          ? "Approved. Stock restored and the order is flagged for a refund."
          : "Rejected. The customer can see your note."
      );
      load();
    } else {
      setError(result.message || "Could not update the request.");
    }
  };

  return (
    <section className="admin-returns">
      <div className="ar-filters" role="tablist" aria-label="Return status filter">
        {FILTERS.map((option) => (
          <button
            key={option.id || "all"}
            type="button"
            role="tab"
            aria-selected={filter === option.id}
            className={`ar-filter ${filter === option.id ? "active" : ""}`}
            onClick={() => setFilter(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {notice && <p className="ar-notice" role="status">{notice}</p>}
      {error && <p className="ar-error" role="alert">{error}</p>}

      {loading ? (
        <Loader label="Loading return requests..." />
      ) : requests.length === 0 ? (
        <p className="ar-muted">No return requests in this view.</p>
      ) : (
        <ul className="ar-list">
          {requests.map((request) => {
            const open = request.status === "requested";
            return (
              <li key={request.id} className="ar-item">
                <div className="ar-item-head">
                  <span className={`ar-badge ar-badge--${request.status}`}>{request.status}</span>
                  <span className="ar-date">{formatDate(request.createdAt)}</span>
                </div>

                <p className="ar-reason">{request.reason}</p>
                {request.decisionNote && <p className="ar-note">Note: {request.decisionNote}</p>}

                {open && (
                  <div className="ar-actions">
                    <input
                      className="ar-input"
                      placeholder="Note for the customer (optional)"
                      aria-label={`Decision note for ${request.id}`}
                      value={notes[request.id] || ""}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [request.id]: event.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="ar-approve"
                      disabled={busyId === request.id}
                      onClick={() => decide(request, "approved")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="ar-reject"
                      disabled={busyId === request.id}
                      onClick={() => decide(request, "rejected")}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default AdminReturns;
