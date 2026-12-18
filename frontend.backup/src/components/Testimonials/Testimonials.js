import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import "./Testimonials.css";

const TESTIMONIALS = [
  {
    name: "Rajesh Sharma",
    location: "Delhi, India",
    rating: 5,
    text: "The Kundli analysis was incredibly accurate. Acharya Devendra pinpointed career challenges I was facing and the remedies have made a real difference.",
    avatar: "R",
  },
  {
    name: "Priya Patel",
    location: "Mumbai, India",
    rating: 5,
    text: "Marriage matching report gave us clarity and confidence. The gemstone recommendation for my Venus has brought noticeable positive changes.",
    avatar: "P",
  },
  {
    name: "Amit Singh",
    location: "Bangalore, India",
    rating: 4,
    text: "Career astrology reading helped me make the right job switch at the right muhurat. Truly grateful for the guidance.",
    avatar: "A",
  },
  {
    name: "Sneha Reddy",
    location: "Hyderabad, India",
    rating: 5,
    text: "Vastu consultation transformed our home's energy. The simple directional remedies brought peace and prosperity to our family.",
    avatar: "S",
  },
  {
    name: "Vikram Joshi",
    location: "Pune, India",
    rating: 5,
    text: "Numerology reading revealed my life path number and the name correction suggestion has improved my confidence immensely.",
    avatar: "V",
  },
];

const Testimonials = () => {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState("next");

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % TESTIMONIALS.length);
      setDirection("next");
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const testimonial = TESTIMONIALS[index];
  const stars = Array.from({ length: 5 }, (_, i) => i < testimonial.rating);

  return (
    <section className="testimonials" aria-label="Testimonials">
      <div className="section-header">
        <div className="header-badge">✧ Client Stories ✧</div>
        <h2>What Our Clients Say</h2>
        <p>
          Real experiences from those who found clarity through Vedic guidance.
        </p>
      </div>

      <div className="testimonial-slider">
        <motion.div
          className="testimonial-card"
          key={index}
          initial={{ opacity: 0, x: direction === "next" ? 30 : -30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction === "next" ? -30 : 30 }}
        >
          <div className="stars">
            {stars.map((_, i) => (
              <span key={i} aria-hidden="true">
                ★
              </span>
            ))}
          </div>
          <p className="testimonial-text">{testimonial.text}</p>
          <div className="testimonial-author">
            <div className="author-avatar">{testimonial.avatar}</div>
            <div className="author-info">
              <strong>{testimonial.name}</strong>
              <span>{testimonial.location}</span>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="testimonial-nav">
        <button
          className="nav-btn prev"
          onClick={() => {
            setDirection("prev");
            setIndex((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
          }}
        >
          ‹
        </button>
        <div className="nav-dots">
          {TESTIMONIALS.map((_, i) => (
            <button
              key={i}
              className={`nav-dot ${i === index ? "active" : ""}`}
              onClick={() => {
                setDirection(i > index ? "next" : "prev");
                setIndex(i);
              }}
              aria-label={`Testimonial ${i + 1}`}
            />
          ))}
        </div>
        <button
          className="nav-btn next"
          onClick={() => {
            setDirection("next");
            setIndex((i) => (i + 1) % TESTIMONIALS.length);
          }}
        >
          ›
        </button>
      </div>
    </section>
  );
};

export default Testimonials;
