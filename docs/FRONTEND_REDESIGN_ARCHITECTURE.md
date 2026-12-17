# Frontend Reimagination — BATCH 0: Discovery & Design Architecture

**Status:** Discovery complete. No implementation begun.
**Repository:** `coder911i/man98909ACWT` · branch `main`
**Scope:** Frontend reimagination only. Backend is the source of truth and is not to be changed.
**Date:** 17 December 2026

---

## 1. Executive summary

The frontend is **not** a blank canvas. A substantial design system already exists and
already matches most of the visual direction this brief describes: an aqua/white/yellow
palette, an SF Pro type stack, a liquid-glass stylesheet, and a working Three.js solar
scene with a sun, nine planets and orbital rings.

That changes what the work is. This is **not** "invent a new identity". It is
**"finish applying an identity that exists, consistently, to every route"** — and that
distinction is the single most important finding in this document.

Three measured facts drive the whole plan:

| Finding | Measurement |
|---|---|
| Design tokens exist and are well-built | 97 stylesheets, 76 tokens, full blue ramp 50–900 |
| But page-level adoption is uneven | Page stylesheets range from **0** to **29** token references |
| Liquid glass is essentially unapplied | **0** of 40 sampled page stylesheets use any glass class |

So the gap is not palette or ambition. It is **coverage and consistency**. Roughly a
third of the surface is still on the pre-redesign look, and the flagship glass treatment
lives in components rather than pages.

---

## 2. Route inventory

**100 `<Route>` declarations → 47 unique paths.** 36 are lazy-loaded with `Suspense`,
so code splitting already exists and must be preserved.

### 2.1 Public marketing and content

| Route | Component | Purpose |
|---|---|---|
| `/` | `Home` | Homepage, 3D solar hero |
| `/about` | `About` | Brand story |
| `/contact` | `Contact` | Enquiry form |
| `/faq` | `Faq` | FAQPage structured data |
| `/blog` | `Blog` | Article listing |
| `/blog/:slug` | `BlogDetails` | Article detail |
| `/vaidik-vidhya` | `VaidikVidhya` | Educational content |
| `/rudraksha-calculator` | `RudrakshaCalculator` | Lead-gen tool |
| `/business-details` | `BusinessDetails` | Legal entity info |
| `/website-disclaimer` | `Disclaimer` | Legal |

### 2.2 Commerce

| Route | Component | Purpose |
|---|---|---|
| `/shop/:mainCategory` | `ShopCategoryPage` | Category listing |
| `/shop/:mainCategory/:subCategory` | `ShopCategoryPage` | Subcategory listing |
| `/category/:category` | `CategoryProducts` | Legacy category path |
| `/rashi/:rashi` | `CategoryProducts` | Zodiac landing |
| `/product/:id` | `ProductDetails` | PDP with 3D viewer |
| `/search` | `SearchResults` | Search results |
| `/wishlist` | `Wishlist` | Saved items |
| `/product-on-demand`, `/shop/product-on-demand` | `ProductOnDemand` | Custom quote request |
| `/checkout` | `Checkout` | Address, coupon, payment |
| `/order-confirmation` | `OrderConfirmation` | Post-purchase |
| `/confirm-order/:token` | `ConfirmOrder` | COD confirmation link |

### 2.3 Authentication and account

| Route | Component | Purpose |
|---|---|---|
| `/login` | `Login` | Login, signup, OTP, Google |
| `/account` | `Youraccount` | Dashboard, orders, addresses, returns |

### 2.4 Consultation

| Route | Component | Purpose |
|---|---|---|
| `/consultation` | `ConsultationHome` | Service discovery |
| `/consultation/:category` | `ConsultationCategory` | Category of services |
| `/consultation/:category/:slug` | `ConsultationDetail` | Consultant/service detail |
| `/consultation/book/:slug` | `ConsultationBooking` | Slot, birth details, consent, pay |
| `/consultation/confirmation` | `ConsultationConfirmation` | Booking confirmed |
| `/mobile-numerology` | `MobileNumerology` | Numerology product |
| `/course/:slug/recorded` | `RecordedCourse` | Recorded content |

### 2.5 Admin

| Route | Component | Purpose |
|---|---|---|
| `/admin/login`, `/adminLogin` | `AdminLogin` | Admin auth |
| `/admin/dashboard`, `/adminDashboard` | `AdminDashboard` | 30 admin modules |

### 2.6 Legal

`/Privacy`, `/privacy-policy`, `/terms`, `/terms-and-conditions`, `/Shipping-Policy`,
`/Shipping-Returns`, `/refund`, `/refund-Policy`, `/returns`, `/consultation-policy`,
`/mobile-numerology-policy`, `/support`

> **Correction (Batch 1):** the duplicate paths noted here (`/Privacy`,
> `/terms`, `/refund`, `/adminDashboard`) are already commented out in `App.js`.
> Verification showed **42 active routes** and only canonical legal paths live
> (`/privacy-policy`, `/terms-and-conditions`, `/refund-Policy`). No consolidation
> was needed — this line was wrong when first written.

---

## 3. Component inventory

**51 component folders.** Grouped by role:

| Group | Components |
|---|---|
| Layout | `Header`, `Footer`, `AnnouncementBar`, `Loader` |
| 3D / immersive | `Hero3D`, `SolarIntro`, `Ambient3D`, `Featured3D`, `Product3D`, `LoginPlanet` |
| Commerce | `Cart`, `ProductOptions`, `ProductSpecs`, `ProductStock`, `ProductImage`, `ProductAuthenticity`, `ProductFaq`, `Reviews`, `Wishlist` |
| Merchandising | `CategoryTiles`, `BestSellers`, `NewArrivals`, `FeaturedGroups`, `FeaturedProducts`, `CategorySearch`, `CategoryGate` |
| Category sections | `RudrakshaSection`, `GemstonesSection`, `CrystalsSection`, `PoojaEssentialsSection`, `ShivlingSection`, `TulsiSection`, `PerfumeSection`, `VastuProductsSection`, `ConchShellSection`, `shaligram` |
| Consultation | `ConsultationSection`, `ConsultationHistory` |
| Account | `AddressBook`, `AddressFields`, `OrderActions`, `OrderEmailLogs` |
| Auth | `GoogleSignIn`, `LoginOfferPopup` |
| Trust / utility | `WhyChooseUs`, `PolicyPage`, `ConsentBanner`, `NewsletterSignup`, `DeliveryEstimate`, `WhatsAppButton`, `AdminKpi` |

**Three.js layer — 11 modules:** `solarSystemScene`, `loginPlanetScene`,
`planetTextures`, `ambientScene`, `featuredScene`, `heroScene`, `productScene`,
`useThreeScene`, `capabilities`, `palette`, plus the scene registry. Already engineered
with DPR capping, disposal, `visibilitychange` pause, `IntersectionObserver` gating and
reduced-motion fallback.

---

## 4. API dependency map

**35 API modules** (37 files less 2 test files). Each maps to a backend domain; the
frontend must consume these contracts unchanged.

| API module | Backend domain |
|---|---|
| `authApi` | `/auth` — login, signup, OTP, Google, refresh, password reset |
| `productApi`, `getProducts`, `getCategories`, `getSubcategories`, `hiddenCategories` | `/products`, `/categories`, `/subcategories` |
| `productOptionApi` | `/products/:id/options` — variants |
| `productImageApi`, `productVideoApi` | Product media |
| `productFaqApi`, `faqApi` | FAQs |
| `cartApi` | `/cart` — get, merge, replace, viewed |
| `orderApi` | `/orders` — create, list, cancel, retry payment, invoice |
| `checkoutApi`, `settingsApi` | `/settings` — public checkout settings, PIN check |
| `couponApi` | `/coupons` |
| `addressApi` | `/addresses` |
| `wishlistApi` | `/wishlist` |
| `reviewApi` | `/reviews` |
| `consultationApi` | `/consultation` — services, consultants, slots, bookings |
| `mobileNumerologyApi`, `mobileNumberRequestApi` | Numerology products |
| `productOnDemandApi` | `/product-on-demand` quote and approval |
| `returnsApi`, `refundsApi` | `/returns`, `/refunds` |
| `inventoryApi` | `/inventory` |
| `reportsApi`, `auditApi` | `/admin/reports`, `/admin/kpi`, `/audit` |
| `bannerApi`, `contentApi`, `announcementApi`, `newsletterApi` | Content management |
| `rudrakshaApi`, `supportApi`, `contactApi` | Niche domains |

**Constraint carried into every later batch:** no mock data, no fabricated orders,
no invented consultant availability. Where a screen has no API, the dependency is
documented and the UI shows an honest empty or unavailable state.

---

## 5. Admin surface

**~30 admin modules**, all currently functional, all to be redesigned without losing
behaviour:

`AdminDashboard`, `AdminInventory`, `AdminReports` (+ `AdminKpi`), `AdminRefunds`,
`AdminReturns`, `AdminConsultations`, `AdminConsultationServices`, `AdminBanners`,
`AdminFaqs`, `AdminProductFaqs`, `AdminContent`, `AdminAnnouncements`,
`AdminNewsletter`, `AdminAudit`, `AdminAccountSettings`, `AdminCheckoutSettings`,
`AdminMobileNumerology`, `AdminRudraksha`, `AdminSupport`, `BlogImagePicker`,
`ProductImagesManager`, `ProductVideoManager`, `ProductVideoPicker`, `OrderRowMenu`,
`AdminLogin`, plus order, customer, product, category, variant and coupon management
inside `AdminDashboard`.

`AdminDashboard.js` is a **209 KB single file** — the largest source file in the project.
It must be decomposed during the admin batch; it is also a review and performance hazard.

**Role rules that must survive the redesign:** `SUPPORT` role sees orders, support and
rescheduling, and is refused refunds, exports, deletes, catalogue writes, backups and
KPIs. Twelve existing tests assert this from both directions.

---

## 6. Design system — what exists and what is missing

### 6.1 Palette (already built, already correct)

The brief asks for pure white, aqua blue, ice blue, deep ocean blue, soft cyan, subtle
gold, warm yellow and controlled dark navy. The existing tokens are exactly that:

```
blue-900 #06303D   blue-600 #0787A0   blue-300 #38D3E8   blue-50  #F0FBFE
blue-800 #07485C   blue-500 #0891B2   blue-200 #A5E9F5   white    #FFFFFF
blue-700 #086378   blue-400 #06B6D4   blue-100 #D6F4FB
yellow-700 #8A6A05  yellow-500 #E8B93A  yellow-300 #FFD966
yellow-600 #B08A0A  yellow-400 #F5C542  yellow-200 #FFE9A8
```

**Recommendation:** keep this ramp. Replacing it with a "new" palette that is the same
colours under different names would be churn without benefit. The work is applying it
everywhere, not renaming it.

### 6.2 Typography (already built)

`SF Pro Text / SF Pro Display → -apple-system → Segoe UI Variable → Roboto →
Noto Sans Devanagari → Helvetica Neue`. Devanagari fallback is present, which matters
for a Hindi-first market.

**Gap:** there is no published type *scale*. Headings, body, labels and legal text do not
yet share a documented modular scale. Batch 1 should define one (display / h1–h4 / body /
caption / legal) and apply it globally.

### 6.3 Liquid glass (built, barely applied)

`styles/liquid-glass.css` exists and is well-formed. But of 40 sampled page stylesheets,
**zero** reference any glass class. Glass currently lives in a handful of components
(header, a few cards) rather than being a page-level system.

This is the largest visual gap between intent and reality, and the highest-leverage fix.

### 6.4 Token adoption by page (the redesign matrix, measured)

| Token refs | Pages |
|---|---|
| **0** | `AdminAccountSettings`, `AdminMobileNumerology`, `BlogImagePicker` |
| 2–9 | `AdminAnnouncements`, `ProductVideo`, `ProductDetailsVideo`, `AdminProductFaqs`, `AdminConsultations`, `OrderRowMenu` |
| 14–29 | `AdminLogin`, `CategoryProducts`, `OrderConfirmation`, `ProductImagesManager`, `SearchResults`, `AdminNewsletter`, `BusinessDetails`, `Faq`, `AdminRefunds` |

Pages at **0** are effectively still on the pre-redesign look. These are the priority
targets for Batch 1 and Batch 6.

---

## 7. Page-by-page redesign matrix

Every route, its redesign state, and the batch that owns it.

| Route group | Current state | Work required | Batch |
|---|---|---|---|
| Homepage | New system, 3D hero live | Composition polish, section rhythm, mobile hero | 2 |
| Category / shop listing | Partially tokenised | Full restyle, filters, empty states | 3 |
| Product detail | Partially tokenised | 3D/gallery harmony, variant UI, sticky buy bar | 3 |
| Search results | Tokenised | Restyle to glass, empty-state design | 3 |
| Cart / mini-cart | Partially | Glass drawer, quantity and coupon UX | 3 |
| Checkout | Partially | Step clarity, PIN checker, payment states | 3 |
| Payment success / failure / pending | Partially | Distinct visual states, recovery path | 3 |
| Login / signup / OTP / reset | Tokenised but no glass | Full redesign, premium auth feel | 4 |
| Customer account | Large legacy file (52 KB) | Decompose and restyle: orders, tracking, returns | 4 |
| Consultation discovery | New sections | Consultant cards, availability clarity | 5 |
| Consultation booking | Functional | Slot picker, birth-details form, consent, pay | 5 |
| Admin (all 30) | Mixed; 3 at zero tokens | Complete redesign, permissions intact | 6 |
| Legal pages | `PolicyPage` shell | Typography scale, readability | 1 |
| Blog / FAQ | Tokenised | Restyle, article typography | 8 |

---

## 8. Asset and 3D requirements inventory

### 8.1 Existing 3D

| Scene | Used on | State |
|---|---|---|
| `solarSystemScene` | Homepage hero | Live — sun, 9 planets, moon, rings, starfield, parallax |
| `loginPlanetScene` | Login | Live |
| `productScene` | PDP | Live |
| `ambientScene`, `featuredScene`, `heroScene` | Sections | Live |

Engineering already in place: DPR cap, geometry/material disposal, pause on hidden tab,
`IntersectionObserver` off-screen pause, reduced-motion path, static fallback without WebGL.

### 8.2 Media reality

| Item | Size | Note |
|---|---|---|
| `src/assets` total | **830 MB** | Must leave the source tree (P0-B) |
| `products/` | 741 MB / 348 files | Per-product folders; not bundled |
| `images/` | 82 MB | Includes 29 MB and 10 MB MP4s |
| `icons/` | 6.9 MB | Zodiac icons, actually imported |
| Assets imported by JS | **31 files** | ~20 MB, mostly product videos |

### 8.3 Assets required but not present

| Need | Status |
|---|---|
| Real product photography | **Placeholder** — 63 files use `PlaceholderImg` |
| Product 3D models (GLB) | **Absent** — brief permits layered photography instead |
| Branded hero video | **Absent** — 3 existing MP4s are unbranded |
| Optimised WebP/AVIF variants | **Absent** — sources are large PNG |
| Poster images for video | **Absent** |

Per the brief: where AI video tooling is unavailable, produce a documented asset
requirement rather than shipping stock footage as branded material.

---

## 9. Backend compatibility constraints

Carried forward unchanged into every batch:

- Express APIs, Prisma schema, MySQL, JWT, OTP, RBAC — untouched.
- Cart, coupon, order, payment, shipping and consultation logic — untouched.
- No mock products, orders, payment success, admin statistics or consultant availability.
- If a backend change proves unavoidable, stop and request approval with the affected
  endpoints named.

---

## 10. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Build does not complete in this environment** (2.5–3 GB needed, 1.9 GB available) | Critical | Toolchain defects already fixed; build must run in CI with ≥4 GB. Cannot visually verify full pages until then. |
| 830 MB media in source | Critical | P0-B before large-scale visual work |
| Admin is one 209 KB file | High | Decompose in Batch 6 before restyling |
| Duplicate legal routes | Medium | 301 consolidation in Batch 1 |
| Glass applied at component level only | High | Make glass a page-level primitive in Batch 1 |
| No browser E2E tests | High | Playwright in Batch 9 (or earlier) |

---

## 11. Batch 1 readiness

Batch 1 (Foundation) can begin immediately and is scoped to:

1. Publish the type scale and wire it to tokens.
2. Promote liquid glass from components to a **page-level primitive**.
3. Restyle the three zero-token pages (`AdminAccountSettings`, `AdminMobileNumerology`, `BlogImagePicker`).
4. Consolidate duplicate legal routes with redirects.
5. Establish the responsive baseline at 320/360/375/390/430 px.

**Open question for the owner:** the brief says "create a completely new design system
from scratch", but the existing palette and type stack already match the stated
direction. Replacing them would be churn. **Confirm that finishing the existing system
is the intent**, or supply a different visual direction.

---

*Discovery only. No source file was modified in this batch.*
