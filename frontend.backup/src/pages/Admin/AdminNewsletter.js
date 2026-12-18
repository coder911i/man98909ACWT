import React, { useCallback, useEffect, useState } from "react";
import { adminGetSubscribers, adminUnsubscribe } from "../../api/newsletterApi";
import "./AdminNewsletter.css";
import Loader from "../../components/Loader/Loader";

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Newsletter subscribers (PRD R11).
 *
 * The footer form and the backend existed, and so did the admin endpoints — but
 * there was no screen, so nobody could see who had subscribed or remove anyone.
 */
const AdminNewsletter = ({ token }) => {
  const [subscribers, setSubscribers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await adminGetSubscribers(token, { limit: 100 });
    if (result.ok) {
      setSubscribers(result.data?.subscribers || []);
      setTotal(result.data?.total ?? (result.data?.subscribers || []).length);
    } else {
      setError(result.message || "Could not load subscribers.");
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const unsubscribe = async (subscriber) => {
    setBusyId(subscriber.id);
    setError("");
    setNotice("");
    const result = await adminUnsubscribe(subscriber.id, token);
    setBusyId("");

    if (result.ok) {
      setNotice(`${subscriber.email} removed from the list.`);
      load();
    } else {
      setError(result.message || "Could not remove the subscriber.");
    }
  };

  return (
    <section className="admin-newsletter">
      <div className="an-head">
        <h2 className="an-title">Newsletter subscribers</h2>
        {!loading && <span className="an-count">{total} total</span>}
      </div>

      {notice && <p className="an-notice" role="status">{notice}</p>}
      {error && <p className="an-error" role="alert">{error}</p>}

      {loading ? (
        <Loader label="Loading subscribers..." />
      ) : subscribers.length === 0 ? (
        <p className="an-muted">No one has subscribed yet.</p>
      ) : (
        <ul className="an-list">
          {subscribers.map((subscriber) => (
            <li className="an-item" key={subscriber.id}>
              <div className="an-who">
                <strong>{subscriber.email}</strong>
                <span className="an-meta">
                  Joined {formatDate(subscriber.createdAt)}
                  {subscriber.isActive === false ? " · unsubscribed" : ""}
                </span>
              </div>
              <button
                type="button"
                className="an-remove"
                disabled={busyId === subscriber.id || subscriber.isActive === false}
                onClick={() => unsubscribe(subscriber)}
              >
                {subscriber.isActive === false
                  ? "Unsubscribed"
                  : busyId === subscriber.id
                    ? "Removing..."
                    : "Unsubscribe"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AdminNewsletter;
