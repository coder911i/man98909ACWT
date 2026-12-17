import React, { useEffect, useState } from "react";
import "./AdminKpi.css";
import BASE_URL from "../../config";
import Loader from "../../components/Loader/Loader";

/**
 * Business KPIs for the admin (PRD H10).
 *
 * The backend decides what can honestly be computed. Three numbers come back null
 * with a reason (visitors, conversion, cart abandonment) because they need GA4 or
 * a client event we do not collect yet. Those are rendered as "not available" with
 * the reason, never as a zero — a zero would read as "nobody visited", which is a
 * different and wrong claim.
 */

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const Card = ({ label, value, note, tone }) => (
  <div className={`kpi-card${tone ? ` kpi-card--${tone}` : ""}`}>
    <span className="kpi-label">{label}</span>
    <span className="kpi-value">{value}</span>
    {note && <span className="kpi-note">{note}</span>}
  </div>
);

const AdminKpi = ({ token }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    fetch(`${BASE_URL}/admin/kpi?days=${days}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((response) => response.json().catch(() => ({})))
      .then((result) => {
        if (cancelled) return;
        if (result?.success) setData(result.data);
        else setError(result?.message || "Could not load KPIs.");
      })
      .catch(() => {
        if (!cancelled) setError("Could not load KPIs.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, days]);

  return (
    <section className="admin-kpi" aria-labelledby="kpi-heading">
      <div className="kpi-head">
        <h3 id="kpi-heading">Business KPIs</h3>
        <label className="kpi-range">
          <span>Last</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
            <option value={365}>365 days</option>
          </select>
        </label>
      </div>

      {loading && <Loader label="Loading…" />}
      {!loading && error && <p className="kpi-status kpi-status--error" role="alert">{error}</p>}

      {!loading && data && (
        <div className="kpi-grid">
          <Card label="Revenue" value={money(data.revenue)} note={`${data.completedOrders} orders`} tone="primary" />
          <Card label="Average order value" value={money(data.aov)} />
          <Card
            label="Repeat rate"
            value={`${data.repeatRate}%`}
            note={`${data.repeatCustomers} of ${data.customers} customers`}
          />
          <Card
            label="Payment success"
            value={data.paymentSuccessRate === null ? "—" : `${data.paymentSuccessRate}%`}
            note={data.paymentAttempts ? `${data.paymentAttempts} attempts` : "no attempts yet"}
          />
          <Card
            label="Return rate"
            value={data.returnRate === null ? "—" : `${data.returnRate}%`}
            note={`${data.returns} returns`}
          />
          <Card
            label="Satisfaction"
            value={data.satisfaction === null ? "—" : `${data.satisfaction} / 5`}
            note={`${data.reviewCount} reviews`}
          />
          <Card label="New customers" value={data.newCustomers} />
          <Card label="Cancelled" value={data.cancelledOrders} tone="muted" />

          {/* The honest gaps, shown as gaps. */}
          <div className="kpi-unavailable">
            <strong>Not available from our data</strong>
            <ul>
              <li><b>Visitors</b> — {data.visitorsNote}</li>
              <li><b>Conversion rate</b> — {data.conversionRateNote}</li>
              <li><b>Cart abandonment</b> — {data.cartAbandonmentNote}</li>
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};

export default AdminKpi;
