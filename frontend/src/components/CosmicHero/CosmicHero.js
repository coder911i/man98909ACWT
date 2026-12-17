import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useThreeScene } from "../../three/useThreeScene";
import { GRAHAS, SURYA } from "../../three/grahaScene";
import "./CosmicHero.css";

/**
 * The cosmic hero: nine grahas orbiting Surya, with editorial typography and a
 * graha carousel.
 *
 * Three things this deliberately does NOT do:
 *
 *  1. It does not add navigation for pages that do not exist. The brief lists
 *     Birth Chart, Kundli Matching, Panchang and similar, but those routes are not
 *     in this application. Shipping links to them would be exactly the "broken
 *     routes and nonfunctional buttons" the same brief forbids.
 *  2. It does not show a photograph in place of the 3D system. If WebGL is
 *     unavailable the poster is a CSS gradient field, and the copy and CTAs stay
 *     fully usable - the scene is decoration over real content.
 *  3. It does not invent graha descriptions. Each line is the traditional
 *     signification of that graha.
 */

// Loaded on demand, so three.js never enters the initial bundle.
const loadScene = () => import("../../three/grahaScene");

const ALL = [SURYA, ...GRAHAS];

const CosmicHero = () => {
  const { containerRef, canvasRef, poster } = useThreeScene(loadScene);
  const [active, setActive] = useState(0);
  const touchStart = useRef(null);

  const go = useCallback((delta) => {
    setActive((current) => (current + delta + ALL.length) % ALL.length);
  }, []);

  // Keyboard control, but only while the hero has focus inside it - a global
  // arrow-key listener would hijack scrolling on the rest of the page.
  const onKeyDown = (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    }
  };

  const onTouchStart = (event) => {
    touchStart.current = event.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (event) => {
    if (touchStart.current == null) return;
    const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
    // 48px is roughly a thumb's travel before it is meant as a swipe.
    if (Math.abs(delta) > 48) go(delta < 0 ? 1 : -1);
    touchStart.current = null;
  };

  const current = ALL[active];

  // Announce the change to a screen reader without moving focus.
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    setAnnouncement(`${current.name}, ${current.english}. ${current.meaning}.`);
  }, [current]);

  return (
    <section
      className="cosmicHero"
      aria-label="Nine grahas of Vedic astrology"
      onKeyDown={onKeyDown}
      tabIndex={-1}
    >
      {/* 3D layer. aria-hidden because it carries no information the copy below
          does not already state. */}
      <div className="cosmicHero__scene" ref={containerRef} aria-hidden="true">
        <canvas ref={canvasRef} className="cosmicHero__canvas" />
        {poster && <div className="cosmicHero__poster" />}
      </div>

      <div className="cosmicHero__scrim" aria-hidden="true" />

      <div className="cosmicHero__content">
        <p className="cosmicHero__eyebrow">Vedic Astrology · Navagraha</p>

        <h1 className="cosmicHero__title">
          <span>Discover Your</span>
          <span className="cosmicHero__titleAccent">Cosmic Destiny</span>
        </h1>

        <p className="cosmicHero__lede">
          Explore the ancient wisdom of Vedic astrology through the movement of the
          nine celestial grahas.
        </p>

        <div className="cosmicHero__actions">
          {/* Both destinations are real routes in this application. */}
          <Link to="/consultation" className="cosmicHero__cta cosmicHero__cta--primary">
            Explore Your Universe
          </Link>
          <a href="#navagraha" className="cosmicHero__cta cosmicHero__cta--ghost">
            Discover Your Grahas
          </a>
        </div>
      </div>

      {/* Carousel */}
      <div
        className="cosmicHero__carousel"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="group"
        aria-roledescription="carousel"
        aria-label="Browse the nine grahas"
      >
        <button
          type="button"
          className="cosmicHero__arrow cosmicHero__arrow--prev"
          onClick={() => go(-1)}
          aria-label="Previous graha"
        >
          <span aria-hidden="true">‹</span>
        </button>

        <div className="cosmicHero__card" aria-live="polite">
          <p className="cosmicHero__cardVedic" lang="sa">{current.vedic}</p>
          <h2 className="cosmicHero__cardName">
            {current.name}
            <span className="cosmicHero__cardEnglish">{current.english}</span>
          </h2>
          <p className="cosmicHero__cardMeaning">{current.meaning}</p>

          <div className="cosmicHero__dots" role="tablist" aria-label="Select a graha">
            {ALL.map((graha, index) => (
              <button
                key={graha.id}
                type="button"
                role="tab"
                aria-selected={index === active}
                aria-label={graha.name}
                className={`cosmicHero__dot${index === active ? " is-active" : ""}`}
                onClick={() => setActive(index)}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          className="cosmicHero__arrow cosmicHero__arrow--next"
          onClick={() => go(1)}
          aria-label="Next graha"
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <p className="sr-only" aria-live="polite">{announcement}</p>
    </section>
  );
};

export default CosmicHero;
