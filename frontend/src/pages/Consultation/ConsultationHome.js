import React from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { Helmet } from "react-helmet-async";
import "./Consultation.css";

export default function ConsultationHome() {
  const seoTitle = "Consultation | Astro Logical Solutions";
  const seoDescription =
    "Learn about Vedic astrology, numerology and Vastu consultations. Information only — no booking required.";

  return (
    <>
      <Helmet>
        <title>{seoTitle}</title>
        <meta name="description" content={seoDescription} />
        <link rel="canonical" href="https://astrologicalsolutions.in/consultation" />
        <meta name="robots" content="index, follow" />
        <meta property="og:title" content={seoTitle} />
        <meta property="og:description" content={seoDescription} />
        <meta property="og:url" content="https://astrologicalsolutions.in/consultation" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Astro Logical Solutions" />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={seoTitle} />
        <meta name="twitter:description" content={seoDescription} />
      </Helmet>
      <Header />
      <section className="consult-hero">
        <div className="consult-hero-content">
          <span className="consult-eyebrow">Guidance & Wisdom</span>
          <h1>Consultation</h1>
          <p>
            Explore Vedic astrology, numerology and Vastu guidance rooted in
            traditional wisdom. This page shares information about each
            tradition so you can decide what resonates with you.
          </p>
          <Link to="/contact" className="consult-cta">
            Speak with Us
          </Link>
        </div>
      </section>

      <section className="consult-section">
        <div className="consult-container">
          <h2 className="consult-h2">Three Paths of Guidance</h2>
          <div className="consult-grid">
            <article className="consult-card">
              <span className="consult-card-symbol">♈</span>
              <h3>Vedic Astrology</h3>
              <p>
                Birth chart analysis, planetary positions, doshas and
                life-path insights based on traditional Jyotish principles.
              </p>
            </article>
            <article className="consult-card">
              <span className="consult-card-symbol">🔢</span>
              <h3>Numerology</h3>
              <p>
                Life path, destiny and name number analysis based on your
                birth date and name, with practical name and number guidance.
              </p>
            </article>
            <article className="consult-card">
              <span className="consult-card-symbol">🏠</span>
              <h3>Vastu Shastra</h3>
              <p>
                Directional energy analysis for homes and offices to balance
                the five elements and create harmonious living spaces.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="consult-section consult-section-alt">
        <div className="consult-container">
          <h2 className="consult-h2">What to Expect</h2>
          <div className="consult-steps">
            <div className="consult-step">
              <span className="consult-step-num">1</span>
              <div>
                <h4>Choose a tradition</h4>
                <p>Astrology, numerology or Vastu — select the path that matches your question.</p>
              </div>
            </div>
            <div className="consult-step">
              <span className="consult-step-num">2</span>
              <div>
                <h4>Share your details</h4>
                <p>Birth date, time and place, or your name and concerns, as relevant.</p>
              </div>
            </div>
            <div className="consult-step">
              <span className="consult-step-num">3</span>
              <div>
                <h4>Receive guidance</h4>
                <p>Traditional insights and practical recommendations tailored to you.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="consult-section">
        <div className="consult-container consult-center">
          <h2 className="consult-h2">Have Questions?</h2>
          <p>
            We are here to help. Reach out through our contact page for any
            questions about our products, services or traditions.
          </p>
          <Link to="/contact" className="consult-cta consult-cta--secondary">
            Contact Us
          </Link>
        </div>
      </section>
      <Footer />
    </>
  );
}
