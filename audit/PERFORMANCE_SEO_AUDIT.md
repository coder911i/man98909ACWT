# PERFORMANCE & SEO AUDIT

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Live performance/SEO metrics not obtainable (SPA shell via static fetch; no Lighthouse/CWV tooling; no node_modules for local build). Findings source-derived.

---

## 1. Build & Bundle

| Item | Status | Evidence |
|---|---|---|
| Build tool | Create React App 5 (react-scripts 5.0.1) | `frontend/package.json` |
| Production build | `npm run build` (not runnable — no node_modules) | `frontend/package.json` scripts |
| Bundle analyser | Not configured | Not in package.json |
| Code splitting | React.lazy/Suspense not observed in inspected files | `App.js` uses static imports for all pages |
| Tree shaking | CRA default | — |

**Finding (PERF-001):** All 38 pages statically imported in `App.js` — no route-based code splitting. Single large bundle likely.

---

## 2. Images & Media Performance

| Item | Status | Evidence |
|---|---|---|
| Image count | ~775 image files in repo | File count |
| Image formats | 381 WebP, 375 PNG, 12 JPG, 7 SVG, 1 ICO | Extension scan |
| Lazy loading | Inconsistent — `loading="lazy"` on some (Checkout addons) but not product gallery | `Checkout.js:639` vs `ProductDetails.js:784` |
| Responsive images | No `srcset`/`sizes` observed | Inspected `` tags |
| External Pinterest images | ~100+ `i.pinimg.com` hotlinks — no control over compression/caching | `MenuData.js` |
| Missing placeholder | `/placeholder-product.jpg` and `/placeholder.png` referenced but not in `public/` | `ProductDetails.js:83`, `Home.js:74` |

**Finding (PERF-002):** External Pinterest hotlinks cause uncontrolled third-party requests — render-blocking and privacy concerns.

---

## 3. Fonts

| Item | Source | Live | Mismatch? |
|---|---|---|---|
| Heading font | Cormorant Garamond (Google Fonts) | Inter | Yes |
| Body font | Mulish (Google Fonts) | Inter | Yes |
| `index.html` | Preconnects to fonts.googleapis.com + gstatic | — | Source only |

**Finding (PERF-003):** Live deployment uses Inter; source declares Cormorant Garamond + Mulish. Font fallback/layout shift risk. Two external font families = 2+ blocking requests.

---

## 4. SEO — Meta & Structured Data

| Item | Status | Evidence |
|---|---|---|
| `<title>` | Dynamic per page (helmet?) | `public/index.html` has base title |
| Meta description | Not verified per route | Uninspected |
| Open Graph | `og:image` = external `https://astrologicalsolutions.in/og/homepage-banner.jpg` | `Home.js:137` |
| Twitter cards | Not observed | — |
| Canonical URL | Not observed | — |
| `sitemap.xml` | Present in `public/` | References homepage-banner.jpg |
| `robots.txt` | Present in `public/` | — |
| JSON-LD / schema.org | Not observed in inspected files | — |

**Finding (SEO-001):** No structured data (Product, Organization, BreadcrumbList, FAQ) observed — rich snippets unavailable.

---

## 5. SEO — Technical

| Item | Status |
|---|---|
| SPA client-side rendering | All content rendered client-side — crawlers must execute JS |
| No server-side rendering | CRA = CSR only |
| No prerendering/snapshots | Not configured |
| Empty `<div id="root"></div>` on static fetch | Confirmed via webfetch (home, /about, /contact) |
| Route-based meta tags | React Helmet? Not observed in inspected files | Unverified |

**Finding (SEO-002):** CSR-only SPA with empty HTML shell — poor for crawlers that don't execute JS; social previews may show empty page.

---

## 6. Core Web Vitals (projected, unverified)

| Metric | Risk | Reason |
|---|---|---|
| LCP | High | Hero image + external fonts + no lazy-loading standard |
| CLS | Medium | Font fallback (Inter vs Cormorant/Mulish), missing placeholders, dynamic content injection |
| FID/TBT | Medium | No code splitting, large bundle, GSAP/framer-motion declared but unused |

---

## 7. Third-Party Requests

| Domain | Purpose | Control |
|---|---|---|
| `i.pinimg.com` | Category/product images (~100+) | None — hotlinked |
| `fonts.googleapis.com` / `gstatic.com` | Google Fonts | External |
| `api.razorpay.com`? | Not observed | — |
| `checkout.payu.in` / `test.payu.in` | Payments | Server-mediated |
| `api.shiprocket.in` | Shipping | Server-mediated |
| Cloudinary (dbb2hkjri) | WhatsApp float image | External |

---

## 8. Performance & SEO Findings Register

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| PERF-001 | P2 | No route-based code splitting; all 38 pages statically imported | `App.js` |
| PERF-002 | P2 | Pinterest hotlinked images — uncontrolled third-party requests | `MenuData.js` |
| PERF-003 | P2 | Font mismatch (source vs live) + two external font families | `index.html`, webfetch live |
| PERF-004 | P3 | Inconsistent lazy-loading; no `srcset`/`sizes` | `ProductDetails.js`, `Checkout.js` |
| PERF-005 | P3 | Missing placeholder images (`/placeholder-product.jpg`, `/placeholder.png`) | `ProductDetails.js:83`, `Home.js:74` |
| SEO-001 | P2 | No JSON-LD structured data | Inspected source files |
| SEO-002 | P2 | CSR-only; empty HTML shell on static fetch | webfetch live site |
| SEO-003 | P3 | Canonical URL / Twitter cards not verified | — |

**No Lighthouse, WebPageTest, or CWV data collected — blocking.**
