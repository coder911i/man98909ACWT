import React, { useCallback, useEffect, useState } from "react";
import { getRefundQueue, markRefunded } from "../../api/refundsApi";
import "./AdminRefunds.css";
import Loader from "../../components/Loader/Loader";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Refund queue.
 *
 * A to-do list, not a payment action: the repository has no PayU refund API, so
 * the money moves outside the system and this records that it did. Nothing on
 * this screen claims a refund happened by itself.
 */
const AdminRefunds = ({ token }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await getRefundQueue(token);
    if (result.ok) setOrders(result.data.orders || []);
    else setError(result.message || "Could not load the refund queue.");
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const record = async (order) => {
    setBusyId(order.id);
    setError("");
    setNotice("");
    const result = await markRefunded(order.id, notes[order.id] || "", token);
    setBusyId("");
    if (result.ok) {
      setNotice(`Refund recorded for ${order.orderNumber}.`);
      load();
    } else {
      setError(result.message || "Could not record the refund.");
    }
  };

  return (
    <section className="admin-refunds">
      <p className="rf-lede">
        These orders are waiting for money to go back to the buyer. Record the refund here
        once it has actually been sent — this screen does not move money itself.
      </p>

      {notice && <p className="rf-notice" role="status">{notice}</p>}
      {error && <p className="rf-error" role="alert">{error}</p>}

      {loading ? (
        <Loader label="Loading the refund queue..." />
      ) : orders.length === 0 ? (
        <p className="rf-muted">Nothing is waiting for a refund.</p>
      ) : (
        <ul className="rf-list">
          {orders.map((order) => (
            <li key={order.id} className="rf-item">
              <div className="rf-item-head">
                <strong className="rf-order">{order.orderNumber}</strong>
                <span className="rf-amount">{money(order.total)}</span>
              </div>
              <p className="rf-meta">
                {(order.user && order.user.email) || order.guestEmail || "—"} ·{" "}
                {order.paymentMethod} · {formatDate(order.cancelledAt || order.createdAt)}
              </p>

              <div className="rf-actions">
                <input
                  className="rf-input"
                  placeholder="Reference (UTR, cheque no.)"
                  aria-label={`Refund reference for ${order.orderNumber}`}
                  value={notes[order.id] || ""}
                  onChange={(event) =>
                    setNotes((current) => ({ ...current, [order.id]: event.target.value }))
                  }
                />
                <button
                  type="button"
                  className="rf-record"
                  disabled={busyId === order.id}
                  onClick={() => record(order)}
                >
                  Mark refunded
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AdminRefunds;
