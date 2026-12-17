import React, { useCallback, useEffect, useRef, useState } from "react";
import { useThreeScene } from "../../three/useThreeScene";
import { SURYA, GRAHAS } from "../../three/grahaData";
import "./SolarIntro.css";

// The Navagraha scene: Surya at the centre with the eight grahas orbiting it.
// solarSystemScene models the eight astronomical planets plus two gem stand-ins,
// which is the wrong cast for an astrology entry experience.
const loadScene = () => import("../../three/grahaScene");

const STORAGE_KEY = "astro.intro.seen";

// Long enough to enjoy, short enough that nobody feels trapped.
const AUTO_DISMISS_MS = 14000;
const FADE_MS = 700;

/** Per-graha inspector details, matching the Stitch cosmic entry design. */
const GRAHA_INFO = {
  Surya:   { title: "Surya · The Sun",       stone: "Ruby (Manikya) & 1 Mukhi Rudraksha",          orbit: "Center · Soul & Vitality" },
  Chandra: { title: "Chandra · The Moon",    stone: "Natural Pearl (Moti) & 2 Mukhi Rudraksha",    orbit: "Orbit 01 · Mind & Serenity" },
  Mangal:  { title: "Mangal · Mars",         stone: "Red Coral (Moonga) & 3 Mukhi Rudraksha",      orbit: "Orbit 02 · Courage & Action" },
  Budh:    { title: "Budh · Mercury",        stone: "Zambian Emerald (Panna) & 4 Mukhi Rudraksha", orbit: "Orbit 03 · Intellect & Speech" },
  Guru:    { title: "Guru · Jupiter",        stone: "Ceylon Yellow Sapphire (Pukhraj) & 5 Mukhi",  orbit: "Orbit 04 · Wisdom & Fortune" },
  Shukra:  { title: "Shukra · Venus",        stone: "Natural Diamond (Heera) & 6 Mukhi Rudraksha", orbit: "Orbit 05 · Harmony & Grace" },
  Shani:   { title: "Shani · Saturn",        stone: "Royal Blue Sapphire (Neelam) & 7 Mukhi",      orbit: "Orbit 06 · Discipline & Karma" },
  Rahu:    { title: "Rahu · North Node",     stone: "Ceylon Hessonite (Gomed) & 8 Mukhi Rudraksha",orbit: "Shadow Node · Illusion & Drive" },
  Ketu:    { title: "Ketu · South Node",     stone: "Vedic Cat's Eye (Lehsunia) & 9 Mukhi",        orbit: "Shadow Node · Liberation & Insight" },
};

/** The graha pills shown along the bottom of the intro. */
const GRAHA_PILLS = [SURYA, ...GRAHAS].map((g) => g.name);

/** True when this browser session has not seen the intro yet. */
export const shouldShowIntro = (storage) => {
  try {
    return !(storage && storage.getItem(STORAGE_KEY) === "1");
  } catch {
    // Private mode can throw on access; showing the intro is the safe default.
    return true;
  }
};

/** Records that the intro has been seen for this session. */
export const markIntroSeen = (storage) => {
  try {
    if (storage) storage.setItem(STORAGE_KEY, "1");
  } catch {
    // Nothing to do — the visitor simply sees it again next navigation.
  }
};

/**
 * The 3D layer, kept in its own component on purpose.
 *
 * The shell below returns null once the intro is dismissed, which unmounts this
 * component and runs `useThreeScene`'s cleanup. Holding the hook in the shell
 * would leave the render loop running against a canvas that is no longer in the
 * document — a quiet, permanent GPU leak on every session.
 */
const SolarIntroStage = () => {
  // The scene reports which body the cursor is over; the tag is drawn here rather
  // than in WebGL so the type stays crisp at any resolution.
  const [hoveredName, setHoveredName] = useState(null);

  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene, {
    onHover: setHoveredName
  });

  return (
    <div
      className={`solar-intro-stage${poster ? " solar-intro-stage--poster" : ""}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {ready && <canvas className="solar-intro-canvas" ref={canvasRef} />}

      {hoveredName && (
        <span className="solar-intro-hover-tag">{hoveredName}</span>
      )}
    </div>
  );
};

/**
 * The cinematic opening.
 *
 * Rules it follows:
 *  - shown once per browser session, never on every navigation
 *  - always dismissible (Enter, Skip, Escape, auto-dismiss), so nobody is trapped
 *  - reduced motion or no WebGL falls back to a static sky, not an empty box
 *  - the scene is disposed the moment it closes, so the homepage is not paying
 *    for a canvas nobody is looking at
 */
const SolarIntro = ({ storage = typeof window !== "undefined" ? window.sessionStorage : null }) => {
  const [visible, setVisible] = useState(() => shouldShowIntro(storage));
  const [closing, setClosing] = useState(false);
  const [selectedGraha, setSelectedGraha] = useState("Surya");
  const enterRef = useRef(null);
  const skipRef = useRef(null);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    markIntroSeen(storage);

    // Let the fade finish before unmounting, so the reveal is not a hard cut.
    window.setTimeout(() => setVisible(false), FADE_MS);
  }, [closing, storage]);

  useEffect(() => {
    if (!visible) return undefined;

    const timer = window.setTimeout(close, AUTO_DISMISS_MS);

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        close();
        return;
      }

      // The dialog is aria-modal, so Tab must not walk into the page behind it.
      if (event.key === "Tab") {
        const focusable = [enterRef.current, skipRef.current].filter(Boolean);
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    // Focus the primary action so a keyboard visitor can leave immediately.
    if (enterRef.current) enterRef.current.focus();

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, close]);

  // Unmounting here is what stops and disposes the scene (see SolarIntroStage).
  if (!visible) return null;

  return (
    <div
      className={`solar-intro${closing ? " solar-intro--closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="AstroLogical Solutions opening sequence"
    >
      <SolarIntroStage />

      {/* Two thin vertical marks on the outer edges, as in the reference frame. */}
      <span className="solar-intro-ornament solar-intro-ornament--left" aria-hidden="true" />
      <span className="solar-intro-ornament solar-intro-ornament--right" aria-hidden="true" />

      {/* The reference frame carries the nav inside the opening: a glass pill with
          the mark, the sections and the account/cart affordances. Decorative here —
          the real nav is mounted underneath — so it is aria-hidden and inert. */}
      <nav className="solar-intro-nav" aria-hidden="true">
        <span className="solar-intro-nav-mark">✦</span>

        <span className="solar-intro-nav-links">
          <span>Solutions</span>
          <span>The Nine Grahas</span>
          <span>Consultations</span>
          <span>Rudraksha</span>
          <span>Gemstones</span>
          <span>About</span>
        </span>

        <span className="solar-intro-nav-icons">
          <span className="solar-intro-nav-icon">◯</span>
          <span className="solar-intro-nav-icon">▢</span>
        </span>
      </nav>

      <div className="solar-intro-copy">
        <p className="solar-intro-eyebrow">
          <span className="solar-intro-rule" aria-hidden="true" />
          <span className="solar-intro-star" aria-hidden="true">✦</span>
          <span className="solar-intro-brand">Astro Logical Solutions</span>
          <span className="solar-intro-star" aria-hidden="true">✦</span>
          <span className="solar-intro-rule" aria-hidden="true" />
        </p>
        <h1 className="solar-intro-title">Align with the Universe</h1>
        <p className="solar-intro-text">
          Discover the cosmic connection behind your journey.
        </p>

        {/* Active graha inspector pill */}
        <div className="solar-intro-inspector">
          <span className="solar-intro-inspector-name">{GRAHA_INFO[selectedGraha].title}</span>
          <span className="solar-intro-inspector-divider" aria-hidden="true">|</span>
          <span className="solar-intro-inspector-stone">{GRAHA_INFO[selectedGraha].stone}</span>
          <span className="solar-intro-inspector-divider hidden-sm solar-intro-inspector-divider--sm" aria-hidden="true">|</span>
          <span className="solar-intro-inspector-orbit hidden-sm">{GRAHA_INFO[selectedGraha].orbit}</span>
        </div>

        {/* 9 Navagraha quick-focus pills */}
        <div className="solar-intro-graha-pills" role="group" aria-label="Select a Navagraha planet">
          {GRAHA_PILLS.map((name) => {
            const active = name === selectedGraha;
            return (
              <button
                key={name}
                type="button"
                className={`solar-intro-graha-btn${active ? " solar-intro-graha-btn--active" : ""}`}
                onClick={() => setSelectedGraha(name)}
              >
                {name}
              </button>
            );
          })}
        </div>

        <div className="solar-intro-actions">
          <button type="button" className="solar-intro-enter" onClick={close} ref={enterRef}>
            Enter the Cosmos
          </button>
          <button type="button" className="solar-intro-skip" onClick={close} ref={skipRef}>
            Skip intro
          </button>
        </div>

        <span className="solar-intro-cue" aria-hidden="true">⌄</span>
      </div>
    </div>
  );
};

export default SolarIntro;
