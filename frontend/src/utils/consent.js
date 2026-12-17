/**
 * Analytics consent.
 *
 * DPDP treats analytics cookies as processing that needs a clear affirmative
 * action, so the choice is stored explicitly and nothing loads until it is made.
 * Absence of a stored choice is "not decided", not "yes".
 */

const KEY = "astro.analytics.consent";

export const CONSENT = Object.freeze({
  GRANTED: "granted",
  DENIED: "denied",
  UNDECIDED: "undecided"
});

/** The stored choice, or UNDECIDED when the visitor has not answered. */
export const readConsent = () => {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === CONSENT.GRANTED || stored === CONSENT.DENIED) return stored;
  } catch {
    // Private mode or a blocked storage API: treat as undecided.
  }
  return CONSENT.UNDECIDED;
};

export const writeConsent = (value) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Nothing to do: the in-memory answer still governs this page view.
  }
  // Let the rest of the app react without a reload.
  window.dispatchEvent(new CustomEvent("astro:consent", { detail: value }));
  return value;
};

export const hasAnalyticsConsent = () => readConsent() === CONSENT.GRANTED;
