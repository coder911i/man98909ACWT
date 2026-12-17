import React from "react";
import { Link } from "react-router-dom";
import { GRAHAS, SURYA } from "../../three/grahaScene";
import "./NavagrahaSection.css";

/**
 * The nine grahas, as cards.
 *
 * This is the target of the hero's "Discover Your Grahas" anchor, so the id is
 * part of the contract: renaming it breaks that CTA.
 *
 * The card colours come from the same graha definitions the 3D scene uses, so a
 * card and its planet can never drift apart. Each card states the traditional
 * signification only - no invented predictions, no fake ratings.
 */

const ALL = [SURYA, ...GRAHAS];

const NavagrahaSection = () => (
  <section className="navagraha" id="navagraha" aria-labelledby="navagraha-title">
    <div className="navagraha__inner">
      <header className="navagraha__head">
        <p className="navagraha__eyebrow">The Nine Celestial Influences</p>
        <h2 className="navagraha__title" id="navagraha-title">
          Navagraha
        </h2>
        <p className="navagraha__lede">
          In Vedic astrology the nine grahas shape temperament, timing and fortune.
          Each one governs a distinct part of life.
        </p>
      </header>

      <ul className="navagraha__grid">
        {ALL.map((graha) => (
          <li className="navagraha__card" key={graha.id} style={{ "--graha-accent": graha.accent }}>
            <span className="navagraha__glyph" lang="sa" aria-hidden="true">
              {graha.vedic}
            </span>
            <h3 className="navagraha__name">
              {graha.name}
              <span className="navagraha__english">{graha.english}</span>
            </h3>
            <p className="navagraha__meaning">{graha.meaning}</p>
          </li>
        ))}
      </ul>

      <div className="navagraha__footer">
        <p className="navagraha__note">
          Want to know where these grahas sat at your birth?
        </p>
        <Link to="/consultation" className="navagraha__cta">
          Book a Vedic Consultation
        </Link>
      </div>
    </div>
  </section>
);

export default NavagrahaSection;
