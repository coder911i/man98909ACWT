import React from "react";
import { motion } from "framer-motion";
import "./AstrologyExperts.css";

const EXPERTS = [
  {
    name: "Acharya Devendra Sharma",
    title: "Vedic Astrologer",
    experience: "15+ years",
    rating: 4.9,
    reviews: 324,
    specialties: ["Kundli Analysis", "Marriage Matching", "Career"],
    image: "https://images.unsplash.com/photo-1507003211169-0a1272a8e396?w=400&h=400&fit=crop",
  },
  {
    name: "Dr. Lakshmi Iyer",
    title: "Numerologist & Vastu Expert",
    experience: "12+ years",
    rating: 4.8,
    reviews: 289,
    specialties: ["Numerology", "Vastu", "Name Correction"],
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop",
  },
  {
    name: "Pandit Ravi Shankar",
    title: "Gemstone Consultant",
    experience: "20+ years",
    rating: 4.9,
    reviews: 412,
    specialties: ["Gemstone Recommendation", "Dosha Analysis", "Rudraksha"],
    image: "https://images.unsplash.com/photo-1500640767792-00d4994a7bcf?w=400&h=400&fit=crop",
  },
  {
    name: "Sister Meera Devi",
    title: "Love & Relationship Specialist",
    experience: "10+ years",
    rating: 4.7,
    reviews: 198,
    specialties: ["Love Compatibility", "Marriage", "Relationship Healing"],
    image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop",
  },
];

const AstrologyExperts = () => (
  <section className="astrology-experts" aria-label="Astrology Experts">
    <div className="section-header">
      <div className="header-badge">✧ Certified Experts ✧</div>
      <h2>Our Astrology Experts</h2>
      <p>
        Consult with certified Vedic astrologers, numerologists, and Vastu
        experts. Each reading is personalized to your birth chart.
      </p>
    </div>

    <div className="experts-grid">
      {EXPERTS.map((expert) => (
        <motion.div
          key={expert.name}
          whileHover={{ y: -8 }}
          whileTap={{ scale: 0.98 }}
          className="expert-card"
        >
          <div className="expert-image">
            <img src={expert.image} alt={expert.name} loading="lazy" />
            <div className="expert-badge">Verified</div>
          </div>
          <div className="expert-info">
            <h3>{expert.name}</h3>
            <span className="expert-title">{expert.title}</span>
            <div className="expert-rating">
              <span aria-hidden="true">★</span>
              <span className="rating-value">{expert.rating}</span>
              <span className="review-count">({expert.reviews})</span>
            </div>
            <span className="expert-experience">{expert.experience}</span>
            <div className="expert-specialties">
              {expert.specialties.map((s) => (
                <span key={s} className="specialty-chip">{s}</span>
              ))}
            </div>
            <button className="expert-book-btn">Book Consultation</button>
          </div>
        </motion.div>
      ))}
    </div>
  </section>
);

export default AstrologyExperts;
