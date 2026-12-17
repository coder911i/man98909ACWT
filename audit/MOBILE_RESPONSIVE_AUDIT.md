# MOBILE RESPONSIVE AUDIT

**Astrological Solutions — Forensic QA Audit**
Target viewports: 320, 360, 375, 390, 393, 414, 430, 480 px (plus tablet/laptop/desktop)
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Live site: https://man98909acwt.vercel.app/

---

## 1. Mobile Testing Status — BLOCKED

Browser-based mobile responsive testing **could not be executed** because:
- `node_modules` is not installed in `frontend/` or `backend/` and dependencies cannot be installed per audit restrictions ("Do not install or upgrade dependencies").
- `npm start` / `npm run build` cannot run, so the app cannot be rendered locally at any viewport.
- The live site at `https://man98909acwt.vercel.app/` is a client-rendered React SPA; `webfetch` returns only the empty shell (`<div id="root"></div>`) with no route-specific rendered content, so viewport-specific rendering cannot be observed.

All mobile findings below are derived from **source-code inspection of CSS media queries and component structure**, not from live rendering. Each is marked "Source-derived (unrendered)".

---

## 2. Mobile Baseline in Source (`frontend/src/index.css`)

`index.css` (lines 73-154) contains a single `@media (max-width: 768px)` block. Key mobile rules:

| Rule | Location | Purpose |
|---|---|---|
| `text-size-adjust: 100%` | index.css:74-75 | Prevents iOS font inflation |
| `img, video, iframe { max-width: 100% }` | index.css:78-82 | Responsive media |
| `input/select/textarea { font-size: 16px !important }` | index.css:96-100 | Prevents iOS zoom on focus |
| `footer a, .astroFooterCol a { display: inline-block; padding: 12px 0 }` | index.css:103-107 | >= 44px tap targets for footer links |
| `.cartIcon, .review-arrow, .viewAll, .explore-btn { min-height: 44px; min-width: 44px }` | index.css:109-118 | >= 44px touch targets |
| `.shop-topbar { display: grid; grid-template-columns: 1fr 1fr }` | index.css:139-143 | Search on own row; Filter + Sort side by side |
| `.shop-topbar .category-search { grid-column: 1 / -1; order: -1; width: 100% }` | index.css:145-153 | Full-width search on mobile |
| `.premium-trust-bar, .product-info-section { margin-left: 0 !important; margin-right: 0 !important; width: 100% !important; padding: 0 16px }` | index.css:125-132 | Remove desktop left offsets on mobile |
| `.product-info-heading { font-size: 22px !important }` | index.css:134-136 | Smaller heading on mobile |

**Gap:** Only ONE media query breakpoint (`max-width: 768px`). No dedicated breakpoints for 320/360/375/390/393/414/430/480 px. No small-tablet, large-tablet, or large-desktop-specific rules.

---

## 3. Component-Level Mobile Concerns (source-derived)

### Header (`Header.js`, `MobileMenu.js`)
- **Hamburger menu:** `MobileMenu.js` renders a sidebar overlay with accordion categories. SearchBar is included inside the mobile sidebar. Touch targets use `FaBars` icon.
- **Logo:** `assets/images/Logo-New.png` — dimensions not defined in source inspected; no explicit width/height constraints found for mobile (risk of oversized logo on 320px).
- **Cart icon:** `header-cart-btn` with `FiShoppingCart` and `header-cart-count` badge. `min-width/min-height: 44px` applied via index.css on mobile — compliant.
- **Account icon:** `FaUser` button, `aria-label="My Account"`, `className="cartIcon"` (misnamed class) — 44px touch target applied on mobile.
- **Navigation:** Desktop navbar uses `onMouseEnter`/`onMouseLeave` for mega menu — **hover-only interactions do not work on touch devices**. The mega menu (`MegaMenu`) is revealed on mouse enter, which is unreachable on mobile; mobile relies on the separate `MobileMenu` sidebar. This is a divergence: desktop mega menu content may not be fully accessible on mobile.
- **Language select:** `<select>` in the offerbar — mobile keyboard behavior not customized.

### CartDrawer (`CartDrawer.js`)
- Quantity increment/decrement buttons (`FiMinus`/`FiPlus`) with `disabled={item.quantity <= 1}`.
- Remove button (`FiTrash2`).
- Cart is localStorage-only (BUG-005) — mobile cart does not persist across devices.
- No explicit mobile layout rules for the cart drawer found in inspected CSS.

### Product Details (`ProductDetails.js`)
- Image gallery thumbnails mapped as buttons; main image/video.
- Quantity selector (−/+ buttons) — no min/max enforcement beyond component logic.
- Add-to-cart / Buy-now buttons — no mobile sticky purchase controls observed in source.
- Product options (`ProductOptions`) — rendering not inspected in detail.
- `min-height: 60vh` loading/error states (lines 527-528, 548-549) — on small phones 60vh may leave little content area.

### Checkout (`Checkout.js`)
- Address form, PIN check, delivery date radio group (`role="radiogroup"`), payment method radio cards.
- Guest fields (name, phone, email) with `inputMode="numeric"` on phone.
- PIN validation regex `^\d{6}$` — Indian 6-digit pincode; mobile numeric keyboard triggered.
- Coupon apply/remove buttons.
- No mobile-specific layout rules observed in inspected source (Checkout.css not read).

### Footer (`Footer.js`)
- Uses `Swiper` with `Autoplay` — `slidesPerView: 1` at 0px, `4` at 577px breakpoint. On mobile (320-576px) it shows 1 slide — reasonable.
- Mobile accordions for Category/Information/Contact/Follow sections (toggle via `toggleAccordion`).
- Newsletter SUBSCRIBE button has no `onClick` (BUG-009) — non-functional on mobile too.
- WhatsApp float button (`atelier-btn`) links to `api.whatsapp.com` with hardcoded phone `917351739191`.

### Home (`Home.js`)
- `CategoryGate` wraps sections; if a category is hidden the section doesn't render.
- Product slider with prev/next arrows using `document.querySelector(".productSlider")?.scrollBy(...)` — touch-scrollable but arrow buttons are small.
- `Slider` component (hero) — not inspected; hero height/cropping on mobile unknown.

---

## 4. Specific Mobile Defects (source-derived)

| ID | Viewport | Defect | Evidence | Severity |
|---|---|---|---|---|
| MR-001 | 320–480px | Only one media-query breakpoint (`max-width: 768px`); no granular mobile breakpoints for 320/360/375/390/393/414/430/480 | `index.css:94` | P2 |
| MR-002 | 320–480px | Desktop mega menu uses `onMouseEnter`/`onMouseLeave` (hover) — unreachable on touch; content may be inaccessible on mobile | `Header.js:157-161` | P2 |
| MR-003 | 320px | Logo dimensions unconstrained; may overflow small-width headers | `Header.js:96` (img, no width) | P3 |
| MR-004 | 320–480px | No dedicated mobile sticky purchase controls (add-to-cart/buy now) observed on ProductDetails | `ProductDetails.js` | P3 |
| MR-005 | 320–480px | `min-height: 60vh` loading/error states may compress content on short phone viewports | `ProductDetails.js:527-549` | P3 |
| MR-006 | 320–480px | Cart persisted in localStorage only — empty on second device (mobile) | `CartContext.js:13-25` | P2 |
| MR-007 | All mobile | No browser rendering performed — mobile layout shifts, overlaps, and clipping not observable | N/A (blocked) | P2 |

---

## 5. Touch Target Audit (WCAG 2.2 AA ≥ 44×44 CSS px)

| Element | Source | Mobile ≥44px? | Status |
|---|---|---|---|
| Footer links | `index.css:103-107` (padding 12px 0, inline-block) | Yes | Compliant |
| Cart icon / account icon | `index.css:109-118` (min-width/height 44px) | Yes | Compliant |
| `.viewAll`, `.explore-btn` | `index.css:109-118` | Yes | Compliant |
| Quantity −/+ buttons | `CartDrawer.js` | Not confirmed (CSS not read) | Unverified |
| Add-to-cart / Buy-now | `ProductDetails.js` | Not confirmed (CSS not read) | Unverified |
| Checkout submit | `Checkout.js` | Not confirmed (CSS not read) | Unverified |
| Mega menu (desktop hover) | `Header.js:157-161` | N/A (hover-only) | Not touch-accessible |

---

## 6. Layout-Shift / Overflow Risks (source-derived)

- Images: `img, video, iframe { max-width: 100% }` (index.css:78-82) — good, prevents horizontal overflow from media.
- Pinterest images in `MenuData.js` are external; if an image fails or loads at unexpected dimensions, layout shift possible.
- No `overflow-x: hidden` on body/html observed in inspected source.
- `viewport-fit=cover` present in live build's `<meta name="viewport">` (not in source `index.html`) — indicates live build differs from source.

---

## 7. Recommendations

1. Add granular mobile breakpoints (320, 375, 414, 480, 640, 768 px) replacing the single 768px query.
2. Convert the desktop mega menu from hover-reveal to click-toggle on mobile, or ensure all mega-menu links are also reachable via the MobileMenu sidebar.
3. Constrain logo max-width on mobile (e.g. `max-width: 120px`).
4. Add sticky mobile purchase bar (add-to-cart + buy now) on product detail pages.
5. Add `overflow-x: hidden` to prevent horizontal scroll.
6. Sync cart to server so mobile cart persists across devices/sessions.
7. Execute real browser mobile testing once dependencies can be installed.
