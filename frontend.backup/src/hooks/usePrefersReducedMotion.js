import { useEffect, useState } from "react";

/**
 * Returns true when the visitor has asked their system to reduce motion.
 *
 * Batch 7. The 3D scenes already honoured this preference through
 * `three/capabilities.js`, and 21 stylesheets honour it for CSS animation, but
 * nothing in the component layer did. That left two autoplaying videos as the
 * one moving thing a motion-sensitive visitor could not stop.
 *
 * WCAG 2.2.2 (Pause, Stop, Hide) applies to any motion that starts
 * automatically and lasts more than five seconds, so this is a conformance
 * issue, not a preference.
 *
 * The media query is read on mount and kept in sync through a change listener,
 * because a visitor can flip the OS setting without reloading the page.
 */
const QUERY = "(prefers-reduced-motion: reduce)";

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;

    const mql = window.matchMedia(QUERY);
    const onChange = (event) => setReduced(event.matches);

    // Safari below 14 only supports the deprecated listener form.
    if (mql.addEventListener) {
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  return reduced;
};

export default usePrefersReducedMotion;
