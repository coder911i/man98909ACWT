import AdminKpi from "../../components/AdminKpi/AdminKpi";
import React, { useState } from "react";
import { exportOrdersCsv } from "../../api/orderApi";
import {
  exportConsultationsCsv,
  exportCouponsCsv,
  exportCustomersCsv,
  exportProductsCsv,
} from "../../api/reportsApi";
import "./AdminReports.css";

const REPORTS = [
  {
    id: "orders",
    title: "Sales",
    detail: "Orders in a date range, newest first. Defaults to the last 30 days.",
    run: (token, range) => exportOrdersCsv(token, range),
  },
  {
    id: "products",
    title: "Products",
    detail: "The catalogue with price, stock, status and whether it is featured.",
    run: (token) => exportProductsCsv(token),
  },
  {
    id: "customers",
    title: "Customers",
    detail: "Name, email, phone, role and join date. No passwords, no tokens.",
    run: (token) => exportCustomersCsv(token),
  },
  {
    id: "coupons",
    title: "Coupons",
    detail: "Every coupon with how often it was actually used.",
    run: (token) => exportCouponsCsv(token),
  },
  {
    id: "consultations",
    title: "Consultations",
    detail: "Bookings with service, consultant, slot, amount and status.",
    run: (token) => exportConsultationsCsv(token),
  },
];

/**
 * Reports (PRD: "Reports — Sales, products, customers, coupons, consultations,
 * exports"). Every button downloads a file the server generates from real rows;
 * none of these numbers are computed in the browser.
 */
const AdminReports = ({ token }) => {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const run = async (report) => {
    setBusy(report.id);
    setError("");
    setNotice("");

    const result = await report.run(token, { from, to });
    setBusy("");

    if (result.ok) setNotice(`${report.title} report downloaded.`);
    else setError(`Could not build the ${report.title.toLowerCase()} report.`);
  };

  return (
    <section className="admin-reports">
      {/* PRD H10: the numbers an owner checks before exporting anything. */}
      <AdminKpi token={token} />

      <div className="rp-range">
        <div className="rp-field">
          <label htmlFor="rp-from">From</label>
          <input id="rp-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="rp-field">
          <label htmlFor="rp-to">To</label>
          <input id="rp-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <p className="rp-hint">The date range applies to the sales report only.</p>
      </div>

      {notice && <p className="rp-notice" role="status">{notice}</p>}
      {error && <p className="rp-error" role="alert">{error}</p>}

      <ul className="rp-list">
        {REPORTS.map((report) => (
          <li className="rp-item" key={report.id}>
            <div>
              <h3 className="rp-title">{report.title}</h3>
              <p className="rp-detail">{report.detail}</p>
            </div>
            <button
              type="button"
              className="rp-download"
              disabled={busy === report.id}
              onClick={() => run(report)}
            >
              {busy === report.id ? "Preparing..." : "Download CSV"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AdminReports;
