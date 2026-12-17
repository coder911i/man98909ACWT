# BROWSER INTERACTION AUDIT

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Browser interaction testing BLOCKED — live site is SPA shell (`<div id="root"></div>`), no route-specific content accessible via static fetch; `node_modules` absent so local run impossible. Findings are source-derived from inspected component files.

---

## 1. Header / Global Navigation Interactions

| Interaction | Element | Implementation | Verified? |
|---|---|---|---|
| Language dropdown | `<select>` onchange | Changes i18n language via `useTranslation` + localStorage | Source |
| Language flag toggle | `FiGlobe` icon | Opens/closes language dropdown list | Source |
| Cart icon | `<button>` | Opens CartDrawer side panel; badge shows cartCount | Source |
| Account icon | `<button>` | Opens account dropdown menu | Source |
| Account dropdown | Click outside closes | `onClick` closes; `Esc` closes account menu | Source |
| Mega menu category | `<Link>` + hover | Desktop: hover reveals submenu. Mobile: sidebar accordion | Source |
| Mobile hamburger | `<button>` | Opens full-screen mobile sidebar menu | Source |
| Mobile close | `<button>` | Closes mobile sidebar | Source |
| Mobile accordion | `<div onClick>` | Toggles sub-category visibility | Source |
| Search | Not found in inspected Header | Search icon present (`FiSearch`) but handler not inspected | Unverified |

**Gap:** Mega menu desktop sub-items revealed on `:hover` only (`onMouseEnter`/`onMouseLeave`) — not keyboard operable (see A11Y-001).

---

## 2. Product Listing & Category Pages

| Interaction | Component | Implementation | Verified? |
|---|---|---|---|
| Category cards | `Home.js` category loop | Click navigates to category page | Source |
| Product grid | `ProductListing` (not inspected) | Cards link to product details | Unverified |
| Product filter/sort | Not inspected | Unverified | Unverified |
| Add to cart (listing) | Not inspected | May use quick-add | Unverified |

**Gap:** ProductListing page interactions not inspected (component not read).

---

## 3. Product Details Page Interactions

| Interaction | Element | Implementation | Verified? |
|---|---|---|---|
| Image gallery thumbnails | `<button>` | Click swaps main image/video | Source |
| Main image click | `<img>` | Opens image in lightbox/modal? Not inspected | Unverified |
| Video thumbnail | `<button>` | Replaces image with `<video controls>` | Source |
| Quantity − | `<button type="button">` | Decrements quantity (min 1) | Source |
| Quantity + | `<button type="button">` | Increments quantity | Source |
| Add to cart | `<button>` | Dispatches `addItem` to CartContext | Source |
| Buy now | `<button>` | Likely add-to-cart + redirect checkout | Source |
| Colour/size option | `<div onClick>` (selectedChoiceIds) | Toggles option selection; updates selectedChoiceIds | Source |
| Choice price delta | Text | Shows `+`/`-` price difference | Source |
| Review stars | `★`/`☆` text repeat | Click interaction unclear — not focusable | Source |
| Review submit | `<form onSubmit>` | Submits rating + comment | Source |
| Coupon apply | `<button>` | Applies coupon via API | Source |
| Share | `FiShare2` icon | Web Share API or copy-to-clipboard? Not inspected | Unverified |

---

## 4. Cart Interactions

| Interaction | Component | Implementation | Verified? |
|---|---|---|---|
| Open cart | Header cart icon | Opens CartDrawer | Source |
| Close cart | CartDrawer close button / backdrop | Closes drawer | Source |
| Adjust quantity | CartDrawer −/+ buttons | Updates CartContext quantity | Source |
| Remove item | CartDrawer remove | Removes from CartContext | Source |
| Apply coupon | CartDrawer input + button | Applies coupon, shows discount | Source |
| Proceed to checkout | CartDrawer button | Navigates to `/checkout` | Source |
| Cart count sync | Header badge | Reacts to CartContext changes | Source |
| Persistence | `localStorage` (`cart-items`) | Cart restored on page reload | Source |

**Gap:** CartDrawer.js inspected — first 162 lines are commented-out dead code; active implementation in remaining lines (not fully read).

---

## 5. Checkout Interactions

| Interaction | Element | Implementation | Verified? |
|---|---|---|---|
| Address select | `<select>` | Chooses saved address | Source |
| New address form | Guest fields (name, phone, pincode, etc.) | Conditional render when no address selected | Source |
| Pincode check | `<button>` | Validates serviceability via Shiprocket | Source |
| Delivery date | Radiogroup (`role="radiogroup"`) | Selects delivery slot | Source |
| Payment method | Radio buttons | COD / Online (PayU) | Source |
| Pay online | PayU hidden form auto-submit | POSTs to PayU hosted checkout | Source |
| Place order (COD) | `<button type="submit">` | Creates order, COD confirmed | Source |
| Coupon apply | `<button>` | Applies discount | Source |
| Order tracking | Tracking page | Shows AWB/status | Source |

**Gap:** Checkout.js inspected only partially (first ~750 lines of ~800+).

---

## 6. Authentication Interactions

| Interaction | Component | Implementation | Verified? |
|---|---|---|---|
| Login form | `<form onSubmit>` | POST `/api/v1/auth/login`, stores access token | Source |
| Signup form | `<form onSubmit>` | POST `/api/v1/auth/signup` | Source |
| OTP send | `<button>` | Sends OTP to phone/email | Source |
| OTP verify | `<form>` | Verifies OTP code | Source |
| Password change | `<form>` | Requires current password; revokes all refresh tokens | Source |
| Logout | Header menu item | Clears tokens, redirects | Source |
| Account menu | Dropdown | View orders, profile, logout | Source |

---

## 7. Footer Interactions

| Interaction | Element | Implementation | Verified? |
|---|---|---|---|
| Quick links | `<Link>` | Navigate to pages | Source |
| Newsletter input | `<input type="email">` | Collects email | Source |
| Newsletter SUBSCRIBE | `<button>` | **No onClick handler** (BUG-009) — dead button | Source |
| Social icons | `<a>` | External links (Facebook, Instagram, YouTube) | Source |
| WhatsApp float | `<a>` + Cloudinary image | Opens WhatsApp chat | Source |
| Trust swiper | Swiper autoplay | Auto-rotating trust badges | Source |
| "Shop by category" footer links | `<Link>` | Category navigation | Source |

---

## 8. Dead / Unreachable Interactions (source-derived)

| ID | Interaction | Why dead | Evidence |
|---|---|---|---|
| INT-001 | Newsletter SUBSCRIBE button | No onClick handler | `Footer.js:296-298` |
| INT-002 | CartDrawer.js lines 2-162 | Entire block commented out | `CartDrawer.js` |
| INT-003 | Home.js video-section (video1-video5) | Commented out (lines 312-329) | `Home.js` |
| INT-004 | Mobile search (if present) | Handler not inspected | — |
| INT-005 | Product share | Handler not inspected | — |

---

## 9. Browser Interaction Findings Register

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| INT-006 | P3 | CartDrawer.js has 162 lines of commented-out dead code | `CartDrawer.js:2-162` |
| INT-007 | P3 | Newsletter SUBSCRIBE button does nothing | `Footer.js:296-298` |
| INT-008 | P3 | Mega menu desktop sub-items unreachable via keyboard | `Header.js:157-161` |
| INT-009 | P3 | ProductListing interactions not verified (component uninspected) | — |
| INT-010 | P3 | Cart add/remove interactions not live-tested (no local run) | BLOCKED |

**No browser interaction was live-tested.** All findings source-derived.
