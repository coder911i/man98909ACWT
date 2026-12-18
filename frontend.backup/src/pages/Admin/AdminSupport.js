import React, { useCallback, useEffect, useState } from "react";
import { getAllTickets, replyToTicket, setTicketStatus } from "../../api/supportApi";
import "./AdminSupport.css";
import Loader from "../../components/Loader/Loader";

const FILTERS = [
  { id: "", label: "All" },
  { id: "open", label: "Open" },
  { id: "pending", label: "Awaiting customer" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];

const formatWhen = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

/** Admin support queue: read the thread, reply, and move the ticket on. */
const AdminSupport = ({ token }) => {
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await getAllTickets(token, filter);
    if (result.ok) setTickets(result.data.tickets || []);
    else setError(result.message || "Could not load tickets.");
    setLoading(false);
  }, [token, filter]);

  useEffect(() => {
    load();
  }, [load]);

  const reply = async (ticket) => {
    const draft = (drafts[ticket.id] || "").trim();
    if (draft.length < 2) return;

    setBusyId(ticket.id);
    setError("");
    const result = await replyToTicket(ticket.id, draft, token);
    setBusyId("");

    if (result.ok) {
      setDrafts((current) => ({ ...current, [ticket.id]: "" }));
      setNotice("Reply sent. The ticket is now awaiting the customer.");
      load();
    } else {
      setError(result.message || "Could not send the reply.");
    }
  };

  const changeStatus = async (ticket, status) => {
    setBusyId(ticket.id);
    setError("");
    const result = await setTicketStatus(ticket.id, status, token);
    setBusyId("");
    if (result.ok) {
      setNotice(`Ticket marked ${status}.`);
      load();
    } else {
      setError(result.message || "Could not update the ticket.");
    }
  };

  return (
    <section className="admin-support">
      <div className="as-filters" role="tablist" aria-label="Ticket status filter">
        {FILTERS.map((option) => (
          <button
            key={option.id || "all"}
            type="button"
            role="tab"
            aria-selected={filter === option.id}
            className={`as-filter ${filter === option.id ? "active" : ""}`}
            onClick={() => setFilter(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {notice && <p className="as-notice" role="status">{notice}</p>}
      {error && <p className="as-error" role="alert">{error}</p>}

      {loading ? (
        <Loader label="Loading tickets..." />
      ) : tickets.length === 0 ? (
        <p className="as-muted">No tickets in this view.</p>
      ) : (
        <ul className="as-list">
          {tickets.map((ticket) => (
            <li key={ticket.id} className="as-item">
              <div className="as-item-head">
                <strong className="as-subject">{ticket.subject}</strong>
                <span className={`as-badge as-badge--${ticket.status}`}>{ticket.status}</span>
              </div>
              <p className="as-meta">
                {ticket.email} · {formatWhen(ticket.createdAt)}
                {ticket.orderId ? ` · order ${ticket.orderId}` : ""}
              </p>

              <ul className="as-thread">
                {(ticket.messages || []).map((entry) => (
                  <li key={entry.id} className={`as-msg as-msg--${entry.authorRole}`}>
                    <span className="as-msg-meta">
                      {entry.authorRole === "admin" ? "Support" : ticket.email} · {formatWhen(entry.createdAt)}
                    </span>
                    <p className="as-msg-body">{entry.body}</p>
                  </li>
                ))}
              </ul>

              {ticket.status !== "closed" && (
                <div className="as-actions">
                  <input
                    className="as-input"
                    placeholder="Reply to the customer"
                    aria-label={`Reply to ${ticket.subject}`}
                    value={drafts[ticket.id] || ""}
                    onChange={(event) =>
                      setDrafts((current) => ({ ...current, [ticket.id]: event.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="as-send"
                    disabled={busyId === ticket.id}
                    onClick={() => reply(ticket)}
                  >
                    Send
                  </button>
                  <button
                    type="button"
                    className="as-resolve"
                    disabled={busyId === ticket.id || ticket.status === "resolved"}
                    onClick={() => changeStatus(ticket, "resolved")}
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    className="as-close"
                    disabled={busyId === ticket.id}
                    onClick={() => changeStatus(ticket, "closed")}
                  >
                    Close
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AdminSupport;
