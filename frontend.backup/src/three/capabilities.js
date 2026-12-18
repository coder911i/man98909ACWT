// Capability probes for the 3D layer.
//
// Everything here is a pure function of the environment it is handed, so the
// decision "should we render WebGL at all" is testable without a browser and
// never depends on render order.

export const QUALITY = Object.freeze({
  OFF: "off",
  LOW: "low",
  HIGH: "high",
});

/** True when the environment exposes a usable WebGL context. */
export const supportsWebGL = (win) => {
  if (!win || !win.document) return false;

  try {
    const canvas = win.document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");

    if (!context) return false;

    // Release the probe context immediately: browsers cap how many live
    // contexts a page may hold, and leaking one here can starve the real scene.
    const lose = context.getExtension && context.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();

    return true;
  } catch {
    return false;
  }
};

/** Respects the OS-level "reduce motion" setting. */
export const prefersReducedMotion = (win) =>
  Boolean(win && win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);

const isSmallScreen = (win) => Boolean(win && typeof win.innerWidth === "number" && win.innerWidth < 768);

const isLowMemory = (win) => {
  const memory = win && win.navigator && win.navigator.deviceMemory;
  return typeof memory === "number" && memory <= 4;
};

/**
 * Picks a quality tier for this device.
 *
 * OFF   — no WebGL, or the user asked for reduced motion: render the poster.
 * LOW   — phones and low-RAM machines: fewer particles, no antialiasing.
 * HIGH  — everything else.
 */
export const detectQuality = (win) => {
  if (!supportsWebGL(win)) return QUALITY.OFF;
  if (prefersReducedMotion(win)) return QUALITY.OFF;
  if (isSmallScreen(win) || isLowMemory(win)) return QUALITY.LOW;
  return QUALITY.HIGH;
};

/** Particle budget per tier — the single knob that keeps fill-rate in check. */
export const particleBudget = (quality) => {
  if (quality === QUALITY.HIGH) return 900;
  if (quality === QUALITY.LOW) return 220;
  return 0;
};
