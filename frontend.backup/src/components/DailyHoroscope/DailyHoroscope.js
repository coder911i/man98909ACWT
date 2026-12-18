import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./DailyHoroscope.css";

const ZODIACS = [
  { sign: "Aries", symbol: "♈", dates: "Mar 21 – Apr 19", element: "Fire", color: "#e84a5f", ruler: "Mangal" },
  { sign: "Taurus", symbol: "♉", dates: "Apr 20 – May 20", element: "Earth", color: "#8a9b0f", ruler: "Shukra" },
  { sign: "Gemini", symbol: "♊", dates: "May 21 – Jun 20", element: "Air", color: "#4a90e2", ruler: "Budh" },
  { sign: "Cancer", symbol: "♋", dates: "Jun 21 – Jul 22", element: "Water", color: "#2b93a8", ruler: "Chandra" },
  { sign: "Leo", symbol: "♌", dates: "Jul 23 – Aug 22", element: "Fire", color: "#e8b93a", ruler: "Surya" },
  { sign: "Virgo", symbol: "♍", dates: "Aug 23 – Sep 22", element: "Earth", color: "#6ab04c", ruler: "Budh" },
  { sign: "Libra", symbol: "♎", dates: "Sep 23 – Oct 22", element: "Air", color: "#b565a7", ruler: "Shukra" },
  { sign: "Scorpio", symbol: "♏", dates: "Oct 23 – Nov 21", element: "Water", color: "#341f3c", ruler: "Mangal" },
  { sign: "Sagittarius", symbol: "♐", dates: "Nov 22 – Dec 21", element: "Fire", color: "#e67e22", ruler: "Guru" },
  { sign: "Capricorn", symbol: "♑", dates: "Dec 22 – Jan 19", element: "Earth", color: "#4a4e69", ruler: "Shani" },
  { sign: "Aquarius", symbol: "♒", dates: "Jan 20 – Feb 18", element: "Air", color: "#4cc9f0", ruler: "Shani" },
  { sign: "Pisces", symbol: "♓", dates: "Feb 19 – Mar 20", element: "Water", color: "#7209b7", ruler: "Guru" },
];

const HOROSCOPE_DATA = {
  Aries: {
    daily: "A dynamic day for new beginnings. Mars energizes your sector of action — take the lead but avoid impulsive conflicts.",
    weekly: "The week favors career moves and bold initiatives. Venus aligns with your sign mid-week, bringing unexpected support.",
    monthly: "A powerful month for personal reinvention. Jupiter's influence expands your horizons — travel and learning are highlighted.",
  },
  Taurus: {
    daily: "Steady progress in financial matters. Venus grounds your energy — focus on practical steps rather than grand gestures.",
    weekly: "Relationships come into focus. A harmonious week for partnerships, with Mercury supporting clear communication.",
    monthly: "Material stability improves. Saturn rewards patience — long-term investments and property matters are favored.",
  },
  Gemini: {
    daily: "Communication is your superpower today. Mercury sharpens your words — ideal for negotiations and networking.",
    weekly: "A socially active week. New connections form easily, especially in professional or creative circles.",
    monthly: "Learning and short travel dominate. Your curiosity leads to valuable discoveries and skill development.",
  },
  Cancer: {
    daily: "Emotional intuition is heightened. Trust your gut feelings — they guide you toward the right decisions.",
    weekly: "Family and home life take center stage. The Moon's influence brings nurturing energy to your closest relationships.",
    monthly: "Inner work and healing are emphasized. This is a month for releasing old patterns and embracing self-care.",
  },
  Leo: {
    daily: "Your charisma shines brightly. The Sun empowers self-expression — creative projects receive recognition.",
    weekly: "Leadership opportunities emerge. Your confidence inspires others, but remember to share the spotlight.",
    monthly: "Romance and creativity flourish. Jupiter expands your heart — new love or creative ventures are possible.",
  },
  Virgo: {
    daily: "Attention to detail brings rewards. Mercury supports analysis and organization — tackle complex tasks now.",
    weekly: "Health and routine come into focus. Small daily improvements compound into significant progress.",
    monthly: "Career recognition is possible. Your diligence doesn't go unnoticed — advancement may be on the horizon.",
  },
  Libra: {
    daily: "Balance and harmony guide your choices. Venus supports diplomacy — resolve conflicts with grace.",
    weekly: "Partnerships deepen. One-on-one connections are especially rewarding this week.",
    monthly: "Artistic and aesthetic pursuits flourish. Beauty and design projects bring both joy and income.",
  },
  Scorpio: {
    daily: "Intensity serves you well. Mars empowers transformation — release what no longer serves you.",
    weekly: "Deep insights emerge. Trust your intuition — it sees beneath surfaces to hidden truths.",
    monthly: "Power and regeneration are themes. This month supports major life transformations and rebirth.",
  },
  Sagittarius: {
    daily: "Adventure calls. Jupiter expands your worldview — say yes to new experiences.",
    weekly: "Learning and exploration dominate. Your optimism opens doors that seemed closed.",
    monthly: "Long-distance travel or higher education is favored. Your philosophy of life evolves.",
  },
  Capricorn: {
    daily: "Discipline yields results. Saturn supports structured effort — focus on your goals.",
    weekly: "Professional recognition approaches. Your hard work builds toward tangible achievement.",
    monthly: "Authority and responsibility increase. Step into leadership with confidence and integrity.",
  },
  Aquarius: {
    daily: "Innovation sparks progress. Uranus inspires unconventional solutions — think outside the box.",
    weekly: "Community and friends bring opportunities. Your network expands in surprising ways.",
    monthly: "Social impact and humanitarian efforts are highlighted. Your ideas inspire others.",
  },
  Pisces: {
    daily: "Creativity flows freely. Neptune enhances imagination — artistic expression is healing.",
    weekly: "Spiritual practices bring peace. Meditation and intuition guide you toward clarity.",
    monthly: "Dreams and visions manifest. Trust the unseen — the universe supports your path.",
  },
};

const DailyHoroscope = () => {
  const [selected, setSelected] = useState(ZODIACS[0]);
  const [tab, setTab] = useState("daily");

  return (
    <section className="daily-horoscope" aria-label="Daily Horoscope">
      <div className="section-header">
        <div className="header-badge">✧ Daily Cosmic Guidance ✧</div>
        <h2>Your Horoscope Today</h2>
        <p>
          Celestial insights for all twelve zodiac signs. Select your sign to
          reveal daily, weekly and monthly guidance.
        </p>

        <div className="tab-selector">
          {["daily", "weekly", "monthly"].map((t) => (
            <button
              key={t}
              className={`horoscope-tab ${tab === t ? "active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="zodiac-grid">
        {ZODIACS.map((zodiac) => (
          <button
            key={zodiac.sign}
            className={`zodiac-card ${selected.sign === zodiac.sign ? "selected" : ""}`}
            onClick={() => setSelected(zodiac)}
            aria-label={`Horoscope for ${zodiac.sign}`}
            aria-pressed={selected.sign === zodiac.sign}
          >
            <div className="zodiac-symbol" style={{ color: zodiac.color }}>
              {zodiac.symbol}
            </div>
            <div className="zodiac-info">
              <h3>{zodiac.sign}</h3>
              <span className="zodiac-dates">{zodiac.dates}</span>
              <span className="zodiac-element">{zodiac.element}</span>
            </div>
            <div className="zodiac-ring" style={{ borderColor: zodiac.color }} />
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="horoscope-detail"
          key={selected.sign + "-" + tab}
        >
          <div className="detail-header">
            <div className="detail-sign" style={{ color: selected.color }}>
              {selected.symbol} {selected.sign}
            </div>
            <div className="detail-ruler">
              Ruler: {selected.ruler} · {selected.element}
            </div>
          </div>
          <div className="detail-reading">
            <h3>{tab.charAt(0).toUpperCase() + tab.slice(1)} Reading</h3>
            <p>{HOROSCOPE_DATA[selected.sign][tab]}</p>
          </div>
          <div className="detail-actions">
            <button className="btn-secondary" onClick={() => setTab("daily")}>
              Daily
            </button>
            <button className="btn-secondary" onClick={() => setTab("weekly")}>
              Weekly
            </button>
            <button className="btn-secondary" onClick={() => setTab("monthly")}>
              Monthly
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
};

export default DailyHoroscope;
