import React, { useCallback, useEffect, useRef, useState } from "react";
import { useThreeScene } from "../../three/useThreeScene";
import "./SolarIntro.css";

const loadScene = () => import("../../three/solarSystemScene");

const STORAGE_KEY = "astro.intro.seen";

// Long enough to enjoy, short enough that nobody feels trapped.
const AUTO_DISMISS_MS = 14000;
const FADE_MS = 700;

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
 * The cinematic opening.
 *
 * Rules it follows:
 *  - shown once per browser session, never on every navigation
 *  - always dismissible, and auto-dismisses so nobody is trapped
 *  - reduced motion or no WebGL falls back to a static sky, not an empty box
 *  - the scene is disposed the moment it closes, so the homepage is not paying
 *    for a canvas nobody is looking at
 */
const SolarIntro = ({ storage = typeof window !== "undefined" ? window.sessionStorage : null }) => {
  const [visible, setVisible] = useState(() => shouldShowIntro(storage));
  const [closing, setClosing] = useState(false);
  const enterRef = useRef(null);
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene);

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
      if (event.key === "Escape") close();
    };

    document.addEventListener("keydown", onKeyDown);
    // Focus the primary action so a keyboard visitor can leave immediately.
    if (enterRef.current) enterRef.current.focus();

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, close]);

  if (!visible) return null;

  return (
    <div
      className={`solar-intro${closing ? " solar-intro--closing" : ""}${poster ? " solar-intro--poster" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="AstroLogical Solutions opening sequence"
    >
      <div className="solar-intro-stage" ref={containerRef}>
        {ready && <canvas className="solar-intro-canvas" ref={canvasRef} />}
      </div>

      <div className="solar-intro-copy">
        <p className="solar-intro-eyebrow">AstroLogical Solutions</p>
        <h1 className="solar-intro-title">Your sky, mapped</h1>
        <p className="solar-intro-text">
          Rudraksha, gemstones and Vedic consultations — read through the same
          nine grahas that have guided this tradition for centuries.
        </p>

        <div className="solar-intro-actions">
          <button type="button" className="solar-intro-enter" onClick={close} ref={enterRef}>
            Enter the store
          </button>
          <button type="button" className="solar-intro-skip" onClick={close}>
            Skip intro
          </button>
        </div>
      </div>
    </div>
  );
};

export default SolarIntro;
