import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getBanners } from "../../api/bannerApi";

/**
 * The homepage hero (PRD "Banner and Content — Hero banners", P1).
 *
 * Shows the first live banner when the admin has published one, and falls back to
 * the built-in copy otherwise — so an empty or failed request never leaves a blank
 * band at the top of the homepage.
 */
const DEFAULT_BANNER = {
  title: "Rudraksha, gemstones and spiritual products in one place",
  subtitle:
    "Explore Mukhi-wise Rudraksha, natural gemstones and certified spiritual products, each with the details that matter — origin, bead size and certification.",
  ctaLabel: "Explore Products",
  ctaHref: "/shop/rudraksha",
  secondaryLabel: "Shop All",
  secondaryHref: "/shop/rudraksha",
};

const HeroBanner = () => {
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getBanners().then((result) => {
      if (cancelled) return;
      if (result.ok && result.data.length > 0) setBanner(result.data[0]);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const shown = banner
    ? {
        title: banner.title,
        subtitle: banner.subtitle || "",
        ctaLabel: banner.ctaLabel || "",
        ctaHref: banner.ctaHref || "",
      }
    : DEFAULT_BANNER;

  return (
    <section className="hero-banner" aria-labelledby="hero-banner-title">
      <div className="hero-banner-content">
        <span className="hero-banner-eyebrow">✦ &nbsp;Authentic &amp; Certified&nbsp; ✦</span>

        <h2 className="hero-banner-title" id="hero-banner-title">
          {shown.title}
        </h2>

        {shown.subtitle && <p className="hero-banner-text">{shown.subtitle}</p>}

        <div className="hero-banner-actions">
          {shown.ctaLabel && shown.ctaHref && (
            <Link to={shown.ctaHref} className="hero-banner-cta hero-banner-cta--primary">
              {shown.ctaLabel}
            </Link>
          )}

          {!banner && (
            <Link to={DEFAULT_BANNER.secondaryHref} className="hero-banner-cta hero-banner-cta--ghost">
              {DEFAULT_BANNER.secondaryLabel}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};

export default HeroBanner;
