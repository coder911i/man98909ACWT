// The analytics module reads its measurement ID at import time, so each case
// re-imports it after setting the env var.

const loadWithId = (id) => {
  process.env.REACT_APP_GA4_ID = id;
  let mod;
  jest.isolateModules(() => {
    mod = require("./analytics");
  });
  return mod;
};

describe("analytics", () => {
  beforeEach(() => {
    delete window.dataLayer;
    delete window.gtag;
    delete process.env.REACT_APP_GA4_ID;
    document.head.innerHTML = "";
  });

  it("does nothing when no measurement ID is configured", () => {
    const analytics = loadWithId("");
    expect(analytics.isAnalyticsEnabled()).toBe(false);
    expect(analytics.initAnalytics()).toBe(false);
    expect(analytics.trackEvent("view_item", {})).toBe(false);
    expect(window.dataLayer).toBeUndefined();
    expect(document.querySelector("script[data-ga4-loader]")).toBeNull();
  });

  it("boots gtag once, without a duplicate loader script", () => {
    const analytics = loadWithId("G-TEST12345");

    expect(analytics.initAnalytics()).toBe(true);
    expect(analytics.initAnalytics()).toBe(false);

    expect(window.dataLayer.length).toBeGreaterThan(0);
    expect(document.querySelectorAll("script[data-ga4-loader]")).toHaveLength(1);
  });

  it("turns the router's page views into events and skips repeats", () => {
    const analytics = loadWithId("G-TEST12345");
    analytics.initAnalytics();

    expect(analytics.trackPageView("/shop/rudraksha", "Rudraksha")).toBe(true);
    // Same path twice: a re-render must not double-count the visit.
    expect(analytics.trackPageView("/shop/rudraksha", "Rudraksha")).toBe(false);
    expect(analytics.trackPageView("/product/1", "Product")).toBe(true);
  });

  it("sends add_to_cart with the GA4 e-commerce fields", () => {
    const analytics = loadWithId("G-TEST12345");
    analytics.initAnalytics();

    analytics.trackAddToCart({ id: "p1", name: "5 Mukhi Rudraksha", price: 1200, quantity: 2 });

    const event = window.dataLayer[window.dataLayer.length - 1];
    expect(event[0]).toBe("event");
    expect(event[1]).toBe("add_to_cart");
    expect(event[2]).toMatchObject({ currency: "INR", value: 2400 });
    expect(event[2].items[0]).toMatchObject({ item_id: "p1", item_name: "5 Mukhi Rudraksha", quantity: 2 });
  });

  it("sends a purchase with its transaction id", () => {
    const analytics = loadWithId("G-TEST12345");
    analytics.initAnalytics();

    analytics.trackPurchase("ORD-1001", 2500, [{ id: "p1", name: "Bracelet", price: 2500 }]);

    const event = window.dataLayer[window.dataLayer.length - 1];
    expect(event[1]).toBe("purchase");
    expect(event[2]).toMatchObject({ transaction_id: "ORD-1001", value: 2500 });
  });
});
