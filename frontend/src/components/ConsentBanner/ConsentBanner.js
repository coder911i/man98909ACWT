import React, { useEffect, useState } from "react";
import "./ConsentBanner.css";
import { CONSENT, readConsent, writeConsent } from "../../utils/consent";
import { initAnalytics } from "../../utils/analytics";

/**
 * Analytics consent prompt.
 *
 * Shown only when the visitor has not answered yet. Accepting is what loads GA4;
 * declining leaves it unloaded. Both choices are stored, so the prompt does not
 * reappear and the decision is auditable.
 */
const ConsentBanner = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Deferred so the banner never competes with the first paint.
    const timer = window.setTimeout(() => {
      setVisible(readConsent() === CONSENT.UNDECIDED);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  const decide = (value) => {
    writeConsent(value);
    if (value === CONSENT.GRANTED) initAnalytics();
    setVisible(false);
  };

  return (
    <div className="consent-banner" role="dialog" aria-live="polite" aria-label="Analytics consent">
      <p className="consent-text">
        We use analytics to understand how the site is used. Nothing loads until you choose.
      </p>
      <div className="consent-actions">
        <button type="button" className="consent-btn consent-btn--ghost" onClick={() => decide(CONSENT.DENIED)}>
          No thanks
        </button>
        <button type="button" className="consent-btn consent-btn--primary" onClick={() => decide(CONSENT.GRANTED)}>
          Allow analytics
        </button>
      </div>
    </div>
  );
};

export default ConsentBanner;
