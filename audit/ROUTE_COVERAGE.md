# ROUTE COVERAGE

**Astrological Solutions — Forensic QA Audit**
Source: `frontend/src/App.js` (single source of truth for frontend routing)
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Live site: https://man98909acwt.vercel.app/ (React SPA; all routes return the same empty `<div id="root"></div>` shell)

---

## 1. Complete Route Inventory (from App.js)

| # | URL | Page name | Component | Public/Protected | Auth required | API dependencies | Major UI sections | Testing status |
|---|-----|-----------|-----------|------------------|---------------|------------------|-------------------|----------------|
| 1 | `/` | Home | `Home` | Public | No | `getTopRatedProducts` | Announcement bar, Header, Slider, CategorySection, category-gated sections (Rudraksha, Shivling, Conch, Shaligram, Gemstones, Rashi, Crystals, Vastu, Pooja, Perfume, Tulsi), product slider, Reviews, BlogData, FAQSection, SacredCommunity, support section, Footer | Source inspected; not browser-tested |
| 2 | `/about` | About | `About` | Public | No | — | Company story, founder info | Not inspected |
| 3 | `/blog` | Blog listing | `Blog` | Public | No | blog API | Blog post list | Not inspected |
| 4 | `/blog/:slug` | Blog detail | `BlogDetails` | Public | No | blog API | Article content, author, date | Not inspected |
| 5 | `/contact` | Contact | `Contact` | Public | No | contact API | Contact form, address, social | Not inspected |
| 6 | `/terms-and-conditions` | Terms | `terms-and-conditions` | Public | No | — | Legal text | Not inspected |
| 7 | `/privacy-policy` | Privacy | `privacy-policy` | Public | No | — | Legal text | Not inspected |
| 8 | `/refund-Policy` | Refund policy | `refund-Policy` | Public | No | — | Legal text | Not inspected |
| 9 | `/Shipping-Policy` | Shipping policy | `ShippingPolicy` | Public | No | — | Legal text | Not inspected |
| 10 | `/website-disclaimer` | Disclaimer | `Disclaimer` | Public | No | — | Disclaimer text | Not inspected |
| 11 | `/consultation-policy` | Consultation policy | `ConsultationPolicy` | Public | No | — | Policy text | Not inspected |
| 12 | `/faq` | FAQ | `Faq` | Public | No | — | FAQ list | Not inspected |
| 13 | `/product/:id` | Product detail | `ProductDetails` | Public | No | `getProductById`, `getProductVideo`, `getProductReviews`, `getMyReview`, `createReview`, `updateReview`, `getCouponsForProduct`, `validateCoupon`, `getLoginOffer`, `getRelatedProducts` | Image gallery, video, title, price, MRP, discount, options, quantity, add-to-cart, buy now, coupon, reviews, FAQ, related products, shipping/return/payment info | Source inspected (full read) |
| 14 | `/product-on-demand` | Product on demand | `ProductOnDemand` | Public | No | productOnDemand API | Custom request form | Not inspected |
| 15 | `/shop/product-on-demand` | Product on demand (dup) | `ProductOnDemand` | Public | No | productOnDemand API | Custom request form | Not inspected |
| 16 | `/shop/:mainCategory` | Shop category | `ShopCategoryPage` | Public | No | categories API | Category product grid | Not inspected |
| 17 | `/shop/:mainCategory/:subCategory` | Shop subcategory | `CategoryProducts` | Public | No | products API | Product grid, filters | Not inspected |
| 18 | `/rashi/:rashi` | Zodiac category | `CategoryProducts` | Public | No | products API | Product grid by rashi | Not inspected |
| 19 | `/search` | Search results | `SearchResults` | Public | No | search API | Search results grid | Not inspected |
| 20 | `/rudraksha-calculator` | Rudraksha calculator | `RudrakshaCalculator` | Public | No | rudraksha API | Calculator form, result | Not inspected |
| 21 | `/mobile-numerology` | Mobile numerology | `MobileNumerology` | Public | No | numerology API | Number input, report | Not inspected |
| 22 | `/mobile-numerology-policy` | Mobile numerology policy | `MobileNumerologyPolicy` | Public | No | — | Policy text | Not inspected |
| 23 | `/admin/login` | Admin login | `AdminLogin` | Protected | Admin | auth API | Login form | Not inspected |
| 24 | `/admin/dashboard` | Admin dashboard | `AdminDashboard` | Protected | Admin | order/product/user APIs | Dashboard cards, charts, tables | Not inspected |
| 25 | `/vaidik-vidhya` | Vaidik Vidhya | `VaidikVidhya` | Public | No | — | Courses, services | Not inspected |
| 26 | `/consultation` | Consultation home | `ConsultationHome` | Public | No | consultation API | Service categories | Not inspected |
| 27 | `/consultation/confirmation` | Consultation confirmation | `ConsultationConfirmation` | Public | No | consultation API | Booking confirmation | Not inspected |
| 28 | `/consultation/book/:slug` | Consultation booking | `ConsultationBooking` | Public | No | consultation API, PayU | Booking form, payment | Not inspected |
| 29 | `/consultation/:category` | Consultation category | `ConsultationHome` | Public | No | consultation API | Category service list | Not inspected |
| 30 | `/consultation/:category/:slug` | Consultation service | `ConsultationService` | Public | No | consultation API | Service detail, booking | Not inspected |
| 31 | `/course/:slug/recorded` | Recorded course | `RecordedCourse` | Public | No | — | Course content | Not inspected |
| 32 | `/adminDashboard` | Admin dashboard (dup) | `AdminDashboard` | Protected | Admin | — | Dashboard | Not inspected |
| 33 | `/adminLogin` | Admin login (dup) | `AdminLogin` | Protected | Admin | — | Login form | Not inspected |
| 34 | `/account` | Customer dashboard | `Youraccount` | Protected | User | user/address/order APIs | Profile, orders, addresses, consultations, wishlist | Not inspected |
| 35 | `/login` | Login | `Login` | Public | No | auth API | Login form | Source partially (Login.test.js exists) |
| 36 | `/checkout` | Checkout | `Checkout` | Public | No (guest allowed) | order/address/coupon/settings APIs | Address, PIN check, delivery date, payment, order summary | Source inspected (full read) |
| 37 | `/order-confirmation` | Order confirmation | `OrderConfirmation` | Public | No | — | Confirmation message | Not inspected |
| 38 | `/confirm-order/:token` | Confirm order (COD) | `ConfirmOrder` | Public | No (token) | order self-service API | Confirmation page | Not inspected |

**Total routes discovered: 38** (36 unique paths; 3 duplicate-render paths: `/product-on-demand`/`/shop/product-on-demand`, `/admin/dashboard`/`/adminDashboard`, `/admin/login`/`/adminLogin`)

---

## 2. Route Observations & Defects

### Duplicate routes (route collision / redundant paths)
- **`/product-on-demand` and `/shop/product-on-demand`** both render `ProductOnDemand` (App.js:94-95). Redundant; one should canonicalize.
- **`/admin/dashboard` and `/adminDashboard`** both render `AdminDashboard` (App.js:110, 130). The non-prefixed variant sits outside the `/admin` namespace, weakening route organization.
- **`/admin/login` and `/adminLogin`** both render `AdminLogin` (App.js:109, 131). Same duplication concern.

### Route ordering / dynamic-segment collision risk
- `/consultation/confirmation` (line 113-116) is declared **before** `/consultation/:category` (line 122-124). React Router matches in declaration order, so `/consultation/confirmation` correctly wins over the dynamic segment. However, `/consultation/book/:slug` (line 117-120) is declared before `/consultation/:category/:slug` (line 125-128) — correct ordering. Fragile: adding new static consultation sub-routes requires careful ordering.

### Casing inconsistency
- `/refund-Policy` (line 85) and `/Shipping-Policy` (line 86) use mixed case; all other public routes are lowercase. URL casing is browser/environment-dependent and can cause canonicalization/SEO issues. `robots.txt` disallows `/refund` and `/Shipping-Returns` which do not match the actual route casing (`/refund-Policy`, `/Shipping-Policy`).

### Missing routes
- **No `/cart` route** exists, yet `Header.js:55-57` defines `handleCartClick()` calling `navigate("/cart")` (dead code — see BUG-002). Cart UX lives only in the `CartDrawer` popup.
- **No `*` / 404 catch-all route** (see BUG-003). Invalid URLs render an empty main content area.
- **No `/register` route** (referenced in robots.txt disallow) — signup appears to be on `/login`.
- **No `/wishlist`, `/orders`, `/order-success`, `/payment`, `/thank-you` routes** — referenced in robots.txt but not implemented.

---

## 3. Protected vs Public Summary

| Category | Routes | Auth enforced in component? |
|---|---|---|
| Public (content) | /, /about, /blog, /blog/:slug, /contact, /terms-and-conditions, /privacy-policy, /refund-Policy, /Shipping-Policy, /website-disclaimer, /consultation-policy, /faq, /product/:id, /product-on-demand, /shop/:mainCategory, /shop/:mainCategory/:subCategory, /rashi/:rashi, /search, /rudraksha-calculator, /mobile-numerology, /mobile-numerology-policy, /vaidik-vidhya, /consultation, /consultation/confirmation, /consultation/book/:slug, /consultation/:category, /consultation/:category/:slug, /course/:slug/recorded, /login, /order-confirmation, /confirm-order/:token | No |
| Public but guest-checkout | /checkout | Optional auth (`optionalAuth`-like pattern on backend); guest allowed |
| Protected (user) | /account | `useAuth` `isLoggedIn` gate in component; backend `protect` middleware |
| Protected (admin) | /admin/login, /admin/dashboard, /adminDashboard, /adminLogin | Backend `restrictTo(['ADMIN'])`; UI-level only |

**Note:** Protection is largely UI/component-level. The backend enforces `protect`/`restrictTo` per route (see backend route controllers), but no frontend route-level guard redirects unauthenticated users away from `/account` — the component renders and relies on API 401s.

---

## 4. Browser Testing Coverage

| Route | Desktop rendered | Mobile rendered (320–480px) | Console inspected | Network inspected | Status |
|---|---|---|---|---|---|
| / (Home) | No (SPA shell fetched only) | No | No | No | Not browser-tested |
| All other 37 routes | No | No | No | No | Not browser-tested |

**Browser testing was not possible** because `node_modules` is not installed and dependencies cannot be installed per audit restrictions; the live site is a client-rendered SPA whose shell HTML contains no route-specific content (all 38 routes return the identical empty `<div id="root"></div>`). Route-by-route browser rendering, console, and network inspection could not be performed and is documented as BLOCKED.

---

## 5. Route Coverage Gaps (documented per Phase 17)

| Gap | Reason |
|---|---|
| No browser rendering of any route | Cannot run `npm start` (no node_modules; install prohibited) |
| Live site is SPA shell only | `webfetch` returns `<div id="root"></div>` for every route — no route-specific HTML to inspect |
| Backend API endpoints not live-tested | No MySQL database available; `.env` not present in repo; real PayU/Shiprocket calls prohibited |
| Admin routes not tested | No authorized test account; destructive actions prohibited |
