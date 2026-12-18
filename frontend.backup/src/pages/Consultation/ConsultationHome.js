import React from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { Helmet } from "react-helmet-async";
import "./Consultation.css";

export default function ConsultationHome() {
  const seoTitle = "Consultation Information | Astro Logical Solutions";
  const seoDescription =
    "Vedic guidance overview: Jyotishya, Vastu Shashtra and direct support. Learn how sacred instruments match your chart — information only, no booking required.";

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
        <div className="consult-container">
          <span className="consult-eyebrow">Vedic Guidance Overview</span>
          <h1 className="consult-h1">How We Match Sacred Instruments to Your Chart</h1>
          <p className="consult-hero-text">
            Astro Logical Solutions is a curated storefront for authentic Vedic
            artifacts. This guide explains how our Jyotishya, Numerology and
            Vastu principles inform product selection.
          </p>
        </div>
      </section>

      <section className="consult-section">
        <div className="consult-container">
          <div className="consult-grid">
            <article className="consult-card">
              <span className="consult-card-icon" aria-hidden="true">auto_awesome</span>
              <h2 className="consult-card-title">Jyotishya &amp; Lahiri Ayanamsa</h2>
              <p className="consult-card-text">
                Planetary gemstone and Rudraksha recommendations follow classical
                Parashari principles using the Chitra Paksha (Lahiri) sidereal
                ephemeris.
              </p>
            </article>
            <article className="consult-card">
              <span className="consult-card-icon" aria-hidden="true">architecture</span>
              <h2 className="consult-card-title">Vastu Shashtra Alignment</h2>
              <p className="consult-card-text">
                Copper pyramids, Meru Shri Yantras, and crystal trees are crafted
                to harmonize directional zones in modern homes and studios.
              </p>
            </article>
            <article className="consult-card">
              <span className="consult-card-icon" aria-hidden="true">mail</span>
              <h2 className="consult-card-title">Direct Support Desk</h2>
              <p className="consult-card-text">
                For product authenticity questions or Rudraksha mukhi guidance,
                write to support@astrologicalsolutions.in.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="consult-section consult-cta-section">
        <div className="consult-container">
          <div className="consult-cta-band">
            <div className="consult-cta-text">
              <h2 className="consult-cta-heading">Explore Lab-Certified Products</h2>
              <p className="consult-cta-description">
                Browse Rudraksha, Navagraha Ratnas, and Vastu pieces ready for
                dispatch.
              </p>
            </div>
            <Link to="/shop" className="consult-cta-btn">
              Browse Catalog
            </Link>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
