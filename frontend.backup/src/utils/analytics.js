// Google Analytics 4 for the storefront.
//
// The measurement ID comes from the environment (REACT_APP_GA4_ID) so a local
// or staging build never reports into the production property, and so the ID
// can change without a code change. When the variable is missing every call
// below is a no-op — the site must never break or block on analytics.

const MEASUREMENT_ID = process.env.REACT_APP_GA4_ID;

let initialised = false;
let lastPagePath = null;

/** True when a measurement ID was supplied at build time. */
export const isAnalyticsEnabled = () => Boolean(MEASUREMENT_ID);

const getWindow = () => (typeof window === "undefined" ? null : window);

/**
 * Injects the gtag.js loader once and sets up the dataLayer queue. Safe to call
 * on every render: the second call returns immediately.
 */
export const initAnalytics = () => {
  const win = getWindow();
  if (!win || initialised || !MEASUREMENT_ID) return false;

  win.dataLayer = win.dataLayer || [];
  // gtag() must push the `arguments` object, not a real array — that is what
  // the Google snippet expects.
  win.gtag = function gtag() {
    win.dataLayer.push(arguments);
  };
  win.gtag("js", new Date());
  // send_page_view is off because the router reports page views itself; letting
  // GA4 also fire on load would double-count the first page.
  win.gtag("config", MEASUREMENT_ID, { send_page_view: false });

  const existing = win.document.querySelector("script[data-ga4-loader]");
  if (!existing) {
    const script = win.document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    script.setAttribute("data-ga4-loader", "true");
    win.document.head.appendChild(script);
  }

  initialised = true;
  return true;
};

/**
 * Single-page apps do not fire a page_view on route change, so the router calls
 * this. Repeats of the same path (re-renders, query-string churn) are ignored.
 */
export const trackPageView = (path, title) => {
  const win = getWindow();
  if (!win || !MEASUREMENT_ID) return false;
  if (!initialised) initAnalytics();
  if (path && path === lastPagePath) return false;

  lastPagePath = path || win.location.pathname;
  win.gtag("event", "page_view", {
    page_path: lastPagePath,
    page_title: title || win.document.title,
    page_location: win.location.href,
  });
  return true;
};

/** Fire any GA4 event. `params` must be a flat object of primitives. */
export const trackEvent = (name, params = {}) => {
  const win = getWindow();
  if (!win || !MEASUREMENT_ID || !name) return false;
  if (!initialised) initAnalytics();
  win.gtag("event", name, params);
  return true;
};

/* ---------------------------------------------------------- shop events */

// GA4's recommended e-commerce shape: `items` carries the product, `value` and
// `currency` sit on the event so revenue reporting works without extra mapping.
const itemOf = (product = {}) => ({
  item_id: product.id || product.productId || undefined,
  item_name: product.name || product.title || undefined,
  price: product.price !== undefined ? Number(product.price) : undefined,
  quantity: product.quantity || 1,
});

export const trackViewItem = (product) =>
  trackEvent("view_item", {
    currency: "INR",
    value: Number(product && product.price) || 0,
    items: [itemOf(product)],
  });

export const trackAddToCart = (product) =>
  trackEvent("add_to_cart", {
    currency: "INR",
    value: (Number(product && product.price) || 0) * (product.quantity || 1),
    items: [itemOf(product)],
  });

export const trackBeginCheckout = (items = [], value = 0) =>
  trackEvent("begin_checkout", {
    currency: "INR",
    value: Number(value) || 0,
    items: items.map(itemOf),
  });

export const trackPurchase = (orderId, value, items = []) =>
  trackEvent("purchase", {
    transaction_id: orderId,
    currency: "INR",
    value: Number(value) || 0,
    items: items.map(itemOf),
  });

export const trackNewsletterSignup = (source = "footer") =>
  trackEvent("newsletter_signup", { method: source });

export const trackWishlistToggle = (product, saved) =>
  trackEvent(saved ? "add_to_wishlist" : "remove_from_wishlist", {
    currency: "INR",
    value: Number(product && product.price) || 0,
    items: [itemOf(product)],
  });

/** Test seam: forget the init flag and the last path. */
export const __resetAnalyticsForTests = () => {
  initialised = false;
  lastPagePath = null;
};
