import { CONSENT, readConsent, writeConsent, hasAnalyticsConsent } from "./consent";

describe("analytics consent", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("treats an unanswered visitor as undecided, never as granted", () => {
    expect(readConsent()).toBe(CONSENT.UNDECIDED);
    expect(hasAnalyticsConsent()).toBe(false);
  });

  it("remembers a granted choice", () => {
    writeConsent(CONSENT.GRANTED);
    expect(readConsent()).toBe(CONSENT.GRANTED);
    expect(hasAnalyticsConsent()).toBe(true);
  });

  it("remembers a declined choice and keeps analytics off", () => {
    writeConsent(CONSENT.DENIED);
    expect(readConsent()).toBe(CONSENT.DENIED);
    expect(hasAnalyticsConsent()).toBe(false);
  });

  it("ignores a stored value it does not recognise", () => {
    localStorage.setItem("astro.analytics.consent", "yes-please");
    expect(readConsent()).toBe(CONSENT.UNDECIDED);
    expect(hasAnalyticsConsent()).toBe(false);
  });
});
