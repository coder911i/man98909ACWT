import React, { useState } from "react";
import BASE_URL from "../../config";
import "./OrderEmailLogs.css";
import Loader from "../../components/Loader/Loader";

const formatWhen = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

/**
 * What we emailed the customer about this order.
 *
 * The endpoint has existed since notifications were built and nothing called it, so
 * "did they get the confirmation?" could only be answered from the database.
 */
const OrderEmailLogs = ({ orderId, token }) => {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }

    setOpen(true);
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${BASE_URL}/orders/${orderId}/email-logs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok) setLogs(data.data?.emailLogs || data.data || []);
      else setError("Could not load the email log.");
    } catch {
      setError("Could not load the email log.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="oel">
      <button type="button" className="oel-toggle" onClick={toggle} aria-expanded={open}>
        {open ? "Hide emails" : "Emails sent"}
      </button>

      {open && (
        <div className="oel-body">
          {loading ? (
            <Loader label="Loading..." />
          ) : error ? (
            <p className="oel-error" role="alert">{error}</p>
          ) : logs.length === 0 ? (
            <p className="oel-muted">No email has been sent for this order.</p>
          ) : (
            <ul className="oel-list">
              {logs.map((log) => (
                <li key={log.id} className="oel-item">
                  <span className="oel-subject">{log.subject || log.type || "Email"}</span>
                  <span className="oel-meta">
                    {log.to || log.email || ""} · {formatWhen(log.createdAt)}
                  </span>
                  {log.status && <span className="oel-status">{log.status}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default OrderEmailLogs;
