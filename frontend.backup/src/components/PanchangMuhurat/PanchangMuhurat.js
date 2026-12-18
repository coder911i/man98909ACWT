import React, { useState, useEffect } from "react";
import "./PanchangMuhurat.css";

const PANCHANG_DATA = {
  tithi: { label: "Tithi", value: "Shukla Paksha Pratipada", meaning: "New beginnings, growth, auspicious for starting ventures" },
  nakshatra: { label: "Nakshatra", value: "Ashwini", meaning: "Healing, speed, swift action, physician's star" },
  yoga: { label: "Yoga", value: "Siddha", meaning: "Fulfillment, success, achievement of goals" },
  karana: { label: "Karana", value: "Bava", meaning: "Creativity, procreation, artistic endeavors" },
  rahuKaal: { label: "Rahu Kaal", value: "07:30 AM – 09:00 AM", meaning: "Inauspicious period — avoid new beginnings" },
  muhurat: { label: "Abhijeet Muhurat", value: "11:45 AM – 12:30 PM", meaning: "Most auspicious time for important activities" },
};

const PanchangMuhurat = () => {
  const [today, setToday] = useState(new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" }));

  useEffect(() => {
    const timer = setInterval(() => setToday(new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })), 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="panchang-muhurat" aria-label="Panchang & Muhurat">
      <div className="section-header">
        <div className="header-badge">✧ Vedic Calendar ✧</div>
        <h2>Panchang & Muhurat</h2>
        <p>
          Today's auspicious timings, lunar phases, and planetary alignments for
          planning your day wisely.
        </p>
      </div>

      <div className="panchang-date">
        <span className="date-icon">📅</span>
        <span className="date-text">{today}</span>
      </div>

      <div className="panchang-grid">
        {Object.entries(PANCHANG_DATA).map(([key, data]) => (
          <div key={key} className="panchang-card">
            <div className="panchang-label">{data.label}</div>
            <div className="panchang-value">{data.value}</div>
            <div className="panchang-meaning">{data.meaning}</div>
          </div>
        ))}
      </div>

      <div className="panchang-guidance">
        <div className="guidance-icon">✦</div>
        <div className="guidance-content">
          <h3>Today's Guidance</h3>
          <p>
            The Moon is waxing in Ashwini nakshatra — an excellent day for
            initiating new projects, healing work, and swift action. Avoid
            important decisions during Rahu Kaal (07:30 AM – 09:00 AM). The
            Abhijeet Muhurat (11:45 AM – 12:30 PM) is the most auspicious window
            for signing agreements, starting travel, or beginning spiritual
            practices.
          </p>
        </div>
      </div>
    </section>
  );
};

export default PanchangMuhurat;
