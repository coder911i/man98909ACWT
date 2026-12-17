import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { createReturn, getMyReturns } from "../../api/returnsApi";
import Footer from "../../components/Footer/Footer";
import "./Returns.css";
import Seo from "../../seo/Seo";
import Loader from "../../components/Loader/Loader";

// Timelines published on /refund-Policy (docs/WEBSITE_POLICY_AUDIT.md). They are
// shown to the customer, never invented here.
const TIMELINE = {
  prepaid: "5–7 working days",
  other: "10–12 working days",
};

const STATUS_COPY = {
  requested: { label: "Under review", tone: "pending" },
  approved: { label: "Approved", tone: "ok" },
  restocked: { label: "Approved — refund in progress", tone: "ok" },
  rejected: { label: "Not approved", tone: "bad" },
  refunded: { label: "Refunded", tone: "ok" },
};

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Customer-facing returns.
 *
 * A request needs an order id and a reason. Everything else — the 7-day window,
 * the refund timelines — comes from the server and the published policy, so this
 * screen never states a rule the business has not published.
 */
const Returns = () => {
  const { accessToken } = useAuth();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError("");
    const result = await getMyReturns(accessToken);

    if (result.ok) setRequests(result.data.requests || []);
    else setLoadError(result.message || "Could not load your return requests.");
    setLoading(false);
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSuccess("");

    if (!orderId.trim()) {
      setFormError("Enter the order number you want to return.");
      return;
    }
    if (reason.trim().length < 10) {
      setFormError("Please describe the reason in at least 10 characters.");
      return;
    }

    setSubmitting(true);
    const result = await createReturn({ orderId: orderId.trim(), reason: reason.trim() }, accessToken);
    setSubmitting(false);

    if (result.ok) {
      setSuccess("Your return request has been submitted. We will review it and update you here.");
      setOrderId("");
      setReason("");
      load();
    } else {
      // The server explains why — out of window, not delivered, already open.
      setFormError(result.message || "Could not submit the request.");
    }
  };

  if (!accessToken && !loading) {
    return (
      <main className="returns-page">
        <h1 className="returns-title">Returns</h1>
        <p className="returns-muted">Please sign in to request a return or track one.</p>
      </main>
    );
  }

  return (
    <>
      <Seo title="Returns & Refunds" description="Return and refund policy for Astro Logical Solutions orders." path="/returns" />
      <main className="returns-page">
      <h1 className="returns-title">Returns &amp; refunds</h1>
      <p className="returns-lede">
        You can request a return, exchange or refund within 7 days of delivery. Prepaid
        refunds are processed in {TIMELINE.prepaid}; other approved refunds in{" "}
        {TIMELINE.other}, back to the original payment method.
      </p>

      <section className="returns-card" aria-labelledby="returns-form-title">
        <h2 id="returns-form-title" className="returns-card-title">Request a return</h2>

        <form onSubmit={handleSubmit} noValidate>
          <label className="returns-label" htmlFor="returns-order">
            Order number
          </label>
          <input
            id="returns-order"
            className="returns-input"
            value={orderId}
            onChange={(event) => setOrderId(event.target.value)}
            placeholder="e.g. ORD-1001"
            autoComplete="off"
          />

          <label className="returns-label" htmlFor="returns-reason">
            What went wrong?
          </label>
          <textarea
            id="returns-reason"
            className="returns-textarea"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe the issue — damaged, incorrect item, or not as described."
          />

          {formError && (
            <p className="returns-error" role="alert">
              {formError}
            </p>
          )}
          {success && (
            <p className="returns-success" role="status">
              {success}
            </p>
          )}

          <button type="submit" className="returns-submit" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit request"}
          </button>
        </form>
      </section>

      <section className="returns-card" aria-labelledby="returns-list-title">
        <h2 id="returns-list-title" className="returns-card-title">Your requests</h2>

        {loading ? (
          <Loader label="Loading your requests..." />
        ) : loadError ? (
          <div>
            <p className="returns-error" role="alert">{loadError}</p>
            <button type="button" className="returns-submit" onClick={load}>
              Try again
            </button>
          </div>
        ) : requests.length === 0 ? (
          <p className="returns-muted">You have not requested a return yet.</p>
        ) : (
          <ul className="returns-list">
            {requests.map((request) => {
              const copy = STATUS_COPY[request.status] || { label: request.status, tone: "pending" };
              return (
                <li key={request.id} className="returns-item">
                  <div className="returns-item-head">
                    <span className={`returns-badge returns-badge--${copy.tone}`}>{copy.label}</span>
                    <span className="returns-date">{formatDate(request.createdAt)}</span>
                  </div>
                  <p className="returns-reason">{request.reason}</p>
                  {request.decisionNote && (
                    <p className="returns-note">Our note: {request.decisionNote}</p>
                  )}
                  {(request.status === "approved" || request.status === "restocked") && (
                    <p className="returns-timeline">
                      Refunds are processed in {TIMELINE.prepaid} for prepaid orders, or{" "}
                      {TIMELINE.other} for other approved refunds.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      </main>

      <Footer />
    </>
  );
};

export default Returns;
