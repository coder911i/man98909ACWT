import React, { useState } from "react";
import { motion } from "framer-motion";
import "./AstrologyServices.css";

const SERVICES = [
  {
    title: "Kundli Analysis",
    icon: "📜",
    description:
      "Deep dive into your birth chart — planetary positions, houses, doshas, and life-path insights.",
    price: "₹2,500",
    duration: "60 min",
    graha: "Guru",
  },
  {
    title: "Marriage Matching",
    icon: "💍",
    description:
      "Ashtakoota Guna Milan compatibility analysis for harmonious unions and marital bliss.",
    price: "₹3,000",
    duration: "45 min",
    graha: "Shukra",
  },
  {
    title: "Career Astrology",
    icon: "💼",
    description:
      "Professional guidance based on your 10th house, Saturn, and Jupiter placements.",
    price: "₹2,000",
    duration: "45 min",
    graha: "Shani",
  },
  {
    title: "Love & Relationship",
    icon: "❤️",
    description:
      "Venus and Mars analysis for romance, compatibility, and relationship timing.",
    price: "₹2,500",
    duration: "50 min",
    graha: "Shukra",
  },
  {
    title: "Business Astrology",
    icon: "📊",
    description:
      "Muhurat and planetary timing for business launches, partnerships, and investments.",
    price: "₹3,500",
    duration: "60 min",
    graha: "Budh",
  },
  {
    title: "Numerology",
    icon: "🔢",
    description:
      "Life path, destiny, and name number analysis based on your birth date and name.",
    price: "₹1,500",
    duration: "30 min",
    graha: "Chandra",
  },
  {
    title: "Vastu Consultation",
    icon: "🏠",
    description:
      "Directional energy analysis for homes and offices to balance the five elements.",
    price: "₹4,000",
    duration: "75 min",
    graha: "Surya",
  },
  {
    title: "Gemstone Recommendation",
    icon: "💎",
    description:
      "Personalized gemstone prescription based on your chart's weak and strong planets.",
    price: "₹1,800",
    duration: "30 min",
    graha: "various",
  },
  {
    title: "Dosha Analysis",
    icon: "⚠️",
    description:
      "Identify Mangal, Kaal Sarp, Pitra and other doshas with effective remedial measures.",
    price: "₹2,200",
    duration: "45 min",
    graha: "Shani",
  },
];

const AstrologyServices = () => {
  const [selected, setSelected] = useState(null);

  return (
    <section className="astrology-services" aria-label="Astrology Services">
      <div className="section-header">
        <div className="header-badge">✧ Sacred Guidance ✧</div>
        <h2>Our Astrology Services</h2>
        <p>
          Expert Vedic consultations tailored to your unique birth chart. Each
          service includes a detailed reading and personalized remedies.
        </p>
      </div>

      <div className="services-grid">
        {SERVICES.map((service) => (
          <motion.div
            key={service.title}
            whileHover={{ y: -8 }}
            whileTap={{ scale: 0.98 }}
            className={`service-card ${selected === service.title ? "selected" : ""}`}
            onClick={() => setSelected(selected === service.title ? null : service.title)}
          >
            <div className="service-icon" style={{ background: `rgba(232, 185, 58, 0.15)` }}>
              {service.icon}
            </div>
            <h3>{service.title}</h3>
            <p>{service.description}</p>
            <div className="service-meta">
              <span>{service.price}</span>
              <span>{service.duration}</span>
              <span>{service.graha}</span>
            </div>
          </motion.div>
        ))}
      </div>

      {selected && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="service-detail"
        >
          <button className="detail-close" onClick={() => setSelected(null)}>
            ✕
          </button>
          <div className="detail-content">
            <h3>{SERVICES.find((s) => s.title === selected).title}</h3>
            <p>
              Book a one-on-one consultation with our certified Vedic astrologers.
              Includes chart analysis, guidance, and remedial recommendations.
            </p>
            <div className="detail-actions">
              <button className="btn-book">Book Consultation</button>
              <button className="btn-close" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </section>
  );
};

export default AstrologyServices;
