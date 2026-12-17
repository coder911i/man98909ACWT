# ACCESSIBILITY AUDIT

**Astrological Solutions — Forensic QA Audit**
Target: WCAG 2.2 AA
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Browser-based assistive-technology testing was BLOCKED (no node_modules; live site is SPA shell). Findings are source-derived.

---

## 1. Markup & Semantics (source-derived)

| Element | File | Assessment |
|---|---|---|
| `<main id="main-content">` | `App.js:75` | Landmark present — good |
| Language select `<select>` | `Header.js:67-81` | Has `id`, `name`, `aria-label`, `title` — good |
| Cart button | `Header.js:122-136` | `type="button"`, `aria-label` with cartCount — good |
| Account button | `Header.js:110-118` | `type="button"`, `aria-label="My Account"`, `title` — good |
| Mobile close button | `MobileMenu.js:31-38` | `aria-label="Close mobile navigation menu"`, `title` — good |
| Mega menu links | `Header.js:163-180` | `<Link>` with `onClick`; chevron icon — keyboard accessible as links |
| Radio buttons (checkout payment) | `Checkout.js:661-691` | `<input type="radio">` with `<label>` wrapper — good |
| Delivery date radiogroup | `Checkout.js:600-622` | `role="radiogroup"`, `aria-label="Delivery date"`, `aria-checked` on buttons — good |
| Checkout form | `Checkout.js:428` | `<form onSubmit>` — good |
| Review form | `ProductDetails.js:1214` | `<form onSubmit>` — good |
| Review stars | `ProductDetails.js:368-371` | `★`/`☆` text repeat — not accessible (no aria-label on stars) |
| Coupon input | `ProductDetails.js:969-976` | `<input type="text">` placeholder, no visible `<label>` | Missing label |
| Newsletter input | `Footer.js:289-294` | `<input type="email">` with `aria-label`, `<label className="footer-sr-only">` — good |
| Newsletter SUBSCRIBE button | `Footer.js:296-298` | `aria-label="Subscribe to newsletter"` but **no onClick** (BUG-009) |
| Thumbnail buttons (product gallery) | `ProductDetails.js:773-789` | `<button type="button">` with `onClick` — good; `aria-pressed` on video thumb — good |
| Quantity −/+ | `ProductDetails.js:1007-1021` | `<button type="button">` with `−`/`+` text — no aria-label | Missing accessible labels |
| Video player | `ProductDetails.js:820-829` | `<video controls>` with `aria-label` — good |
| Breadcrumb links | `ProductDetails.js:742-762` | `<Link>` elements — good |
| `dangerouslySetInnerHTML` (description) | `ProductDetails.js:1110` | Sanitized via DOMPurify — good for XSS, not an a11y issue |

---

## 2. Keyboard Navigation

| Component | Keyboard operable? | Evidence |
|---|---|---|
| Header nav links | Yes (`<Link>` renders `<a>`) | `Header.js` |
| Mega menu (desktop hover) | Partially — hover-reveal (`onMouseEnter`) not keyboard-triggerable | `Header.js:157-161` |
| Mobile menu accordion | Yes (click/Enter on div with onClick) | `MobileMenu.js:64` — div with onClick, may not be focusable |
| Cart quantity −/+ | Yes (`<button>`) | `CartDrawer.js` / `ProductDetails.js` |
| Payment radio | Yes (`<input type="radio">`) | `Checkout.js` |
| Delivery date radiogroup | Yes (role=radio buttons) | `Checkout.js:600-622` |
| Review stars | No — `★` text repeat, no focusable controls | `ProductDetails.js:368-371` |
| Coupon apply button | Yes (`<button>`) | `ProductDetails.js:980` |

**Gap:** Mega menu revealed on hover only — keyboard users cannot reach mega-menu sub-items via the desktop navbar (mobile sidebar is separate). The accordion titles in MobileMenu are `<div>` with `onClick` — may not be focusable/announced.

---

## 3. Focus & Touch Targets

| Item | ≥44×44px on mobile? | Evidence |
|---|---|---|
| Footer links | Yes | `index.css:103-107` (padding 12px 0) |
| Cart/account icons | Yes | `index.css:109-118` (min-width/height 44px) |
| `.viewAll`, `.explore-btn` | Yes | `index.css:109-118` |
| Quantity −/+ | Unverified (CSS not read) | |
| Add-to-cart / Buy-now | Unverified | |
| Newsletter SUBSCRIBE | Unverified | |

**Focus indicator:** No `:focus-visible` or focus-ring styles observed in inspected `index.css`. Likely relies on browser default.

---

## 4. Colour & Contrast

Design tokens document contrast ratios in comments:
- `--c-aqua-ink: #00708C` — 5.3:1 (text on ivory/white)
- `--c-aqua-light: #33B5D1` — 7.2:1 (text/glow on navy)
- `--c-gold-ink: #7F6409` — 5.3:1 (text on ivory/white)
- `--c-gold-dark: #A88A18` — navy text stays 5.3:1

Body `color`/`background` are commented out (`index.css:40-41`) — default rendering may not use these tokens, so actual contrast depends on per-component CSS (not read).

---

## 5. Images & Alt Text

| Image | Alt text? | Quality |
|---|---|---|
| Logo (Header/Footer) | `alt="Astro Logical Solutions"` | Good |
| Product thumbnails | `alt={productTitle} ${index+1}` / `alt={productTitle}` | Good |
| Main product image | `alt={productTitle}` | Good |
| Video | `aria-label` | Good |
| WhatsApp float image | `alt=""` | Decorative — acceptable |
| Heading decoration images | `alt="Heading decoration"` | Good |
| Category icons (Pinterest) | No alt (background-ish images in MenuData) | Missing — but these are data URLs rendered as ``? Not inspected how they render |
| Pinterest images | `alt` unknown | External — cannot verify |

---

## 6. Screen Reader / ARIA

- `aria-label` used on: language select, cart button, account button, mobile close, video, newsletter input, SUBSCRIBE button, thumbnail video thumb (`aria-pressed`).
- `aria-hidden="true"` on decorative icons (`FaGlobe`, `FiShoppingCart`, `FiShare2`).
- No `aria-live` regions observed for dynamic updates (cart count changes, coupon errors, form errors) — screen readers won't be notified of cart updates or validation errors.
- `role="radiogroup"` on delivery date — good.
- `role="alert"` on video error message (`ProductDetails.js:816`) — good.

**Gap:** No live-region announcements for cart/add-to-cart/coupon errors/form validation.

---

## 7. Reduced Motion

No `prefers-reduced-motion` media query observed in inspected `index.css`. Swiper autoplay and any animations would not respect reduced-motion. The (absent) 3D hero would also need a fallback.

---

## 8. Forms & Labels

| Form | Labels | Error announcement |
|---|---|---|
| Login | not inspected | |
| Checkout address | `<label htmlFor>` on guest fields; AddressFields component uninspected | Errors in `formError` div with `role="alert"` (Checkout.js:728-732) — good |
| Coupon (product page) | Input has placeholder only, no `<label>` | `couponError` paragraph — not aria-live |
| Review form | Select + textarea (no `<label>` on select) | Error/success paragraphs with inline color — not announced |
| Newsletter | `<label className="footer-sr-only">` + `aria-label` on input | No submit handler |

---

## 9. Accessibility Findings Register

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| A11Y-001 | P2 | Mega menu hover-only on desktop — keyboard-unreachable sub-items | `Header.js:157-161` |
| A11Y-002 | P2 | No `aria-live` regions for cart/coupon/form dynamic updates | `CartContext.js`, `ProductDetails.js`, `Checkout.js` |
| A11Y-003 | P2 | Coupon input lacks `<label>` (placeholder only) | `ProductDetails.js:969-976` |
| A11Y-004 | P2 | Quantity −/+ buttons lack accessible labels (`−`/`+` text only) | `ProductDetails.js:1007-1021` |
| A11Y-005 | P3 | No `:focus-visible`/focus-ring styles observed | `index.css` |
| A11Y-006 | P3 | No `prefers-reduced-motion` handling | `index.css` |
| A11Y-007 | P3 | Mobile menu accordion titles are `<div onClick>` — focusability uncertain | `MobileMenu.js:62-74` |
| A11Y-008 | P3 | Product star rating rendered as `★`/`☆` text, not accessible | `ProductDetails.js:368-371` |
| A11Y-009 | P4 | Swiper autoplay may cause motion issues without reduced-motion fallback | `Footer.js:61-65` |

**No browser/assistive-technology testing performed (BLOCKED). All a11y findings source-derived and marked accordingly.**
