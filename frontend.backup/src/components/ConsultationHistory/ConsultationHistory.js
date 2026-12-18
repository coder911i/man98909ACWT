import React, { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "../../api/consultationApi";
import "./ConsultationHistory.css";
import Loader from "../../components/Loader/Loader";

const formatSlot = (value) => {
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

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

/**
 * Consultation history (PRD: "Past and upcoming bookings").
 *
 * The server decides what is upcoming and what is past, so the split can never
 * disagree with the timezone the booking was made in.
 */
const ConsultationHistory = ({ token }) => {
  const [upcoming, setUpcoming] = useState([]);
  const [past, setPast] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const result = await getMyBookings(token);
    if (result.ok) {
      setUpcoming(result.data.upcoming || []);
      setPast(result.data.past || []);
    } else {
      setError(result.message || "Could not load your consultations.");
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const renderList = (items, emptyText) => {
    if (items.length === 0) return <p className="ch-muted">{emptyText}</p>;

    return (
      <ul className="ch-list">
        {items.map((booking) => (
          <li key={booking.id} className="ch-item">
            <div className="ch-item-main">
              <strong className="ch-service">
                {(booking.service && booking.service.title) || "Consultation"}
              </strong>
              <span className="ch-consultant">
                with {(booking.consultant && booking.consultant.name) || "our astrologer"}
              </span>
            </div>
            <div className="ch-item-meta">
              <span>{formatSlot(booking.slotStart)}</span>
              <span className={`ch-badge ch-badge--${booking.status}`}>{String(booking.status).replace(/_/g, " ")}</span>
              <span className="ch-amount">{money(booking.amount)}</span>
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section className="consultation-history" aria-labelledby="ch-title">
      <h2 id="ch-title" className="ch-title">Consultations</h2>

      {loading ? (
        <Loader label="Loading your consultations..." />
      ) : error ? (
        <div>
          <p className="ch-error" role="alert">{error}</p>
          <button type="button" className="ch-retry" onClick={load}>Try again</button>
        </div>
      ) : (
        <>
          <h3 className="ch-subtitle">Upcoming</h3>
          {renderList(upcoming, "No upcoming consultations.")}
          <h3 className="ch-subtitle">Past</h3>
          {renderList(past, "No past consultations yet.")}
        </>
      )}
    </section>
  );
};

export default ConsultationHistory;
