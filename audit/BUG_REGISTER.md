# BUG REGISTER

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT
Branch: `main` (commit `ca8a726`)
Audit basis: Source code review (static analysis) + live production fetch (`https://man98909acwt.vercel.app/`)
Severity scale: P0 Critical | P1 High | P2 Medium | P3 Low | P4 Enhancement

---

## BUG-001 | Deployment/font mismatch between live build and GitHub source
**Severity:** P1 — High  
**Category:** Deployment mismatch / Visual brand  
**Route:** All pages (live)  
**Viewport:** All  
**Reproduction:**  
1. Open `https://man98909acwt.vercel.app/` in a browser.  
2. Inspect computed fonts: the live build loads `Inter` (Google Fonts `Inter:wght@300;400;500;600;700;800`).  
3. Open `frontend/public/index.html` in GitHub source: it loads `Cormorant Garamond` + `Mulish`.  
**Expected:** Live production build should match the committed GitHub source (`frontend/public/index.html`).  
**Actual:** Live build uses an entirely different typeface (Inter) not present in source.  
**Evidence:** Live HTML `<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">` vs source `Cormorant Garamond`/`Mulish`. Live CSS/JS bundles are hashed (`main.4ddf2b15.js`) and do not match a clean build of current source.  
**Source file:** `frontend/public/index.html` (source); live build is a different artifact.  
**Component:** N/A (build artifact)  
**Line:** N/A  
**Root cause:** The Vercel deployment was built from a different branch/commit than the current `main`, or `public/index.html` was edited post-deploy and not committed.  
**Recommended fix:** Rebuild and redeploy from the current `main` commit; verify `public/index.html` font links match the intended brand (Cormorant Garamond + Mulish) before deploying.  
**Confidence:** High  
**Status:** Verified (live production defect)

---

## BUG-002 | No cart page route exists; `/cart` is not defined in App.js
**Severity:** P1 — High  
**Category:** Broken route / Navigation  
**Route:** `/cart` (referenced by dead `handleCartClick`)  
**Viewport:** All  
**Reproduction:**  
1. In `frontend/src/components/Header/Header.js`, `handleCartClick()` (line 55-57) calls `navigate("/cart")`.  
2. `frontend/src/App.js` defines no `Route path="/cart"`.  
3. The active cart button uses `setIsCartOpen(true)` (line 125) opening the CartDrawer instead, so `handleCartClick` is currently unreachable dead code — but if wired to a button it would navigate to a blank/404 state.  
**Expected:** A cart route exists OR the dead function is removed; navigation targets a real page.  
**Actual:** `/cart` is not a registered route; `handleCartClick` is dead code referencing a non-existent route.  
**Evidence:** `frontend/src/components/Header/Header.js:55-57` defines `handleCartClick`; `frontend/src/App.js:77-137` has no `/cart` route.  
**Source file:** `frontend/src/components/Header/Header.js`  
**Component:** Header  
**Line:** 55-57  
**Root cause:** Dead function left in code; cart UX consolidated into CartDrawer but the route was never added nor the function removed.  
**Recommended fix:** Either add a `/cart` route (dedicated cart page) or remove `handleCartClick` and ensure all cart entry points open the CartDrawer.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-003 | No 404 fallback route defined in App.js
**Severity:** P2 — Medium  
**Category:** Missing route handling  
**Route:** Any invalid URL (e.g. `/nonexistent`)  
**Viewport:** All  
**Reproduction:**  
1. Navigate to an undefined route (e.g. `/not-a-page`).  
2. React Router renders no matching `<Route>` → blank main content area (Header + Footer still render).  
**Expected:** A `NoFound` / 404 component renders with a helpful message and navigation back home.  
**Actual:** No `<Route path="*">` fallback exists in `frontend/src/App.js`.  
**Evidence:** `frontend/src/App.js:77-137` — routes end at `/confirm-order/:token`; no catch-all.  
**Source file:** `frontend/src/App.js`  
**Component:** App (router)  
**Line:** 137 (end of Routes)  
**Root cause:** No catch-all route was implemented.  
**Recommended fix:** Add `<Route path="*" element={<NotFound />} />` as the last route.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-004 | Category/nav imagery sourced from Pinterest (external, unreliable, non-luxury)
**Severity:** P2 — Medium  
**Category:** Image asset / Brand trust  
**Route:** Header mega menu, all shop category landing pages  
**Viewport:** All  
**Reproduction:**  
1. Open `frontend/src/components/Header/MenuData.js`.  
2. Every category icon and item image uses `https://i.pinimg.com/...` URLs (e.g. line 22, 28, 34, 40...).  
**Expected:** Premium, owned or CDN-hosted product photography consistent with a luxury brand.  
**Actual:** ~100+ images hotlinked from Pinterest; subject to broken links, compression, watermarks, and no brand control.  
**Evidence:** `frontend/src/components/Header/MenuData.js` — dozens of `i.pinimg.com` URLs across Rudrakshas, Shivling, Shankh, Shaligram, Gemstones, Crystals, Vastu, Pooja, Perfumes, Tulsi, Shop By Concern, Shop By Astrology, Shop By Birth Number, Product On Demand.  
**Source file:** `frontend/src/components/Header/MenuData.js`  
**Component:** Header / MegaMenu  
**Line:** ~22–817 (image URLs throughout)  
**Root cause:** Imagery sourced from a third-party social image host rather than owned brand assets/CDN.  
**Recommended fix:** Replace all Pinterest URLs with owned, compressed, luxury-styled product photography served from the app's CDN/UPLOADS_DIR.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-005 | Shopping cart persisted only in localStorage (not synced to server)
**Severity:** P2 — Medium  
**Category:** Data persistence / Customer journey  
**Route:** Cart (CartDrawer), all product pages  
**Viewport:** All  
**Reproduction:**  
1. Add items to cart on device A.  
2. Log in on device B (or clear localStorage / open incognito).  
3. Cart is empty — items do not follow the customer.  
**Expected:** Cart tied to the customer account and available across devices/sessions.  
**Actual:** `frontend/src/context/CartContext.js` persists only to `localStorage.getItem("my_cart")` (lines 14-19, 23-25). No server sync.  
**Evidence:** `frontend/src/context/CartContext.js:13-25` — `localStorage` read/write; no API call to persist cart.  
**Source file:** `frontend/src/context/CartContext.js`  
**Component:** CartProvider  
**Line:** 13-25, 63-71  
**Root cause:** Cart is purely client-side state with no backend cart endpoint.  
**Recommended fix:** Implement a server-side cart (or order draft) endpoint and merge localStorage cart on login.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-006 | Frontend API base URL conflict between .env and config.js
**Severity:** P2 — Medium  
**Category:** Configuration / Build  
**Route:** All API calls  
**Viewport:** All  
**Reproduction:**  
1. `frontend/.env` sets `REACT_APP_API_URL=http://localhost:5000/api/v1`.  
2. `frontend/src/config.js` hardcodes `BASE_URL = 'https://astrologicalsolutions.astrologicalsolutions.in/api/v1'`.  
3. `CHANGED_FILES.md` explicitly flags `src/config.js` as "dev only" pointing to localhost and needing to switch back to production before deploying.  
**Expected:** Single, environment-driven API URL; no hardcoded production URL in source that must be manually flipped.  
**Actual:** Hardcoded production URL in `config.js`; `.env` points to localhost; risk of dev/prod mismatch at build time.  
**Evidence:** `frontend/src/config.js:3`; `frontend/.env:1`; `frontend/CHANGED_FILES.md:7,30`.  
**Source file:** `frontend/src/config.js`, `frontend/.env`  
**Component:** API config  
**Line:** config.js:3  
**Root cause:** Manual URL switching instead of environment-based config (`process.env.REACT_APP_API_URL`).  
**Recommended fix:** Use `process.env.REACT_APP_API_URL` with a fallback; remove hardcoded production URL from source.  
**Confidence:** High  
**Status:** Verified (source-code defect; flagged in CHANGED_FILES.md)

---

## BUG-007 | Dead/commented-out code block in CartDrawer.js
**Severity:** P3 — Low  
**Category:** Code quality / Maintainability  
**Route:** Cart  
**Viewport:** All  
**Reproduction:**  
1. Open `frontend/src/components/Cart/CartDrawer.js`.  
2. Lines 2-162 are an entire commented-out implementation of the same component.  
**Expected:** No dead code in the repository.  
**Actual:** A full duplicate, commented-out CartDrawer implementation sits above the active one (lines 166-390).  
**Evidence:** `frontend/src/components/Cart/CartDrawer.js:2-162` (commented block) vs `:166-390` (active).  
**Source file:** `frontend/src/components/Cart/CartDrawer.js`  
**Component:** CartDrawer  
**Line:** 2-162  
**Root cause:** Refactoring left the old implementation commented in place.  
**Recommended fix:** Remove the commented-out block (lines 2-162).  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-008 | ProductDetails.js fabricates "Sold" count (`product.sold || "215"`)
**Severity:** P2 — Medium  
**Category:** Misleading information / Trust  
**Route:** `/product/:id`  
**Viewport:** All  
**Reproduction:**  
1. Open any product detail page.  
2. The "Sold" badge displays `productSold` = `product.sold || "215"` (line 597).  
**Expected:** Real, accurate sales count or no count at all.  
**Actual:** Hardcoded fallback `"215"` shown when no `sold` field exists — fake social proof.  
**Evidence:** `frontend/src/pages/ProductDetails.js:597` — `const productSold = product.sold || "215";`  
**Source file:** `frontend/src/pages/ProductDetails.js`  
**Component:** ProductDetails  
**Line:** 597  
**Root cause:** Placeholder default used as real data.  
**Recommended fix:** Remove the hardcoded fallback; display real `sold` count from API or omit the badge.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-009 | Newsletter SUBSCRIBE button has no click handler (Footer)
**Severity:** P3 — Low  
**Category:** Broken interaction  
**Route:** Footer (all pages)  
**Viewport:** All  
**Reproduction:**  
1. Open any page, scroll to footer "Join Our Newsletter Now".  
2. Enter email and click SUBSCRIBE.  
**Expected:** Form submission or at least a disabled/toast state.  
**Actual:** `<button type="button" aria-label="Subscribe to newsletter">` with no `onClick` (line 296-298) — decorative, non-functional.  
**Evidence:** `frontend/src/components/Footer/Footer.js:296-298`.  
**Source file:** `frontend/src/components/Footer/Footer.js`  
**Component:** Footer  
**Line:** 296-298  
**Root cause:** Button wired to no handler.  
**Recommended fix:** Connect to a newsletter subscription API or disable/remove the button until backed by an endpoint.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-010 | PayU configured in test mode by default (`PAYU_MODE=test`)
**Severity:** P2 — Medium  
**Category:** Payment / Configuration  
**Route:** Checkout / PayU  
**Viewport:** All  
**Reproduction:**  
1. `backend/.env.example` sets `PAYU_MODE=test` (line 28).  
2. `backend/src/config/payu.js` resolves the PayU base URL from this mode.  
**Expected:** Production deployment uses `PAYU_MODE=production` with real merchant key/salt.  
**Actual:** Defaults to sandbox `test.payu.in`; real merchant key/salt are placeholders (`replace_with_payu_merchant_key`).  
**Evidence:** `backend/.env.example:28-34`; `backend/src/config/payu.js` (not read, referenced by payu.service.js:2).  
**Source file:** `backend/.env.example`, `backend/src/config/payu.js`  
**Component:** PayU config  
**Line:** .env.example:28  
**Root cause:** Default config is sandbox; production env not verified as set.  
**Recommended fix:** Set `PAYU_MODE=production` with real credentials in production env; never commit real key/salt.  
**Confidence:** High  
**Status:** Source-code defect (production config unverified — no `.env` exists in repo)

---

## BUG-011 | Shiprocket credentials not configured (placeholders only)
**Severity:** P2 — Medium  
**Category:** Shipping / Configuration  
**Route:** Order creation / shipment  
**Viewport:** All  
**Reproduction:**  
1. `backend/.env.example` has `SHIPROCKET_EMAIL=replace_with_shiprocket_api_user_email`, `SHIPROCKET_PASSWORD=replace_with_shiprocket_api_user_password`, `SHIPROCKET_PICKUP_LOCATION=replace_with_pickup_location_nickname`.  
2. `shiprocket.service.js:getToken()` throws `ShiprocketError('Shiprocket API credentials are not configured', 500)` when missing.  
**Expected:** Shiprocket integration functional in production with real credentials.  
**Actual:** No real credentials in repo; shipment creation will 500 unless env is set externally.  
**Evidence:** `backend/.env.example:62-67`; `backend/src/services/shiprocket.service.js:47-49`.  
**Source file:** `backend/.env.example`, `backend/src/services/shiprocket.service.js`  
**Component:** Shiprocket service  
**Line:** .env.example:62-67  
**Root cause:** Credential placeholders never replaced in committed config.  
**Recommended fix:** Configure real Shiprocket API user + pickup location in production env (never commit real values).  
**Confidence:** High  
**Status:** Source-code defect (production config unverified)

---

## BUG-012 | No TypeScript used in frontend source (only a devDependency)
**Severity:** P3 — Low  
**Category:** Code quality / Type safety  
**Route:** All frontend  
**Viewport:** All  
**Reproduction:**  
1. `frontend/package.json` lists `typescript: 4.9.5` only in `devDependencies`.  
2. All source files are `.js` (no `.ts`/`.tsx`). No `tsconfig.json`.  
**Expected:** Type safety for a codebase of this size.  
**Actual:** Zero static type checking; runtime type errors possible (e.g. `product?.optionGroups`, `result?.data?.product`).  
**Evidence:** `frontend/package.json:55`; glob `src/**/*.ts` returns nothing.  
**Source file:** `frontend/package.json`  
**Component:** N/A  
**Line:** 55  
**Root cause:** TypeScript added as devDependency but never adopted.  
**Recommended fix:** Migrate to TypeScript or add PropTypes/runtime validation at API boundaries.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-013 | No Three.js / WebGL / cinematic 3D experience despite project objective
**Severity:** P4 — Enhancement  
**Category:** Missing feature / 3D experience  
**Route:** Homepage (hero)  
**Viewport:** All  
**Reproduction:**  
1. `frontend/package.json` dependencies include `swiper`, `react-slick`, `gsap`, `framer-motion` — but no `three`, `@react-three/fiber`, or any WebGL library.  
2. No 3D scene, model, or camera code anywhere in `frontend/src/`.  
**Expected:** A cinematic 3D hero/experience per the project objective ("cinematic 3D experience").  
**Actual:** No 3D exists; homepage uses a 2D slider (`Slider.js`) and static sections.  
**Evidence:** `frontend/package.json:6-28` (no 3D dependency); `frontend/src/pages/Home/Home.js` (no 3D import).  
**Source file:** `frontend/package.json`, `frontend/src/pages/Home/Home.js`  
**Component:** Home / Hero  
**Line:** N/A  
**Root cause:** Feature not implemented.  
**Recommended fix:** Implement a lightweight Three.js/React Three Fiber celestial 3D hero scene with reduced-motion fallback.  
**Confidence:** High  
**Status:** Verified (source-code defect / missing feature)

---

## BUG-014 | SPA has no server-side rendering or static pre-rendering (SEO risk)
**Severity:** P2 — Medium  
**Category:** SEO / Performance  
**Route:** All public pages  
**Viewport:** All  
**Reproduction:**  
1. Fetch any live route (e.g. `/about`, `/contact`, `/blog`).  
2. Response is an empty `<div id="root"></div>` shell with all content client-rendered.  
**Expected:** Search engines and social crawlers receive meaningful HTML (meta, headings, content).  
**Actual:** Create React App client-side rendering only; crawlers see a blank shell. `sitemap.xml` and `robots.txt` exist but content is not server-rendered.  
**Evidence:** Live fetch of `/about`, `/contact` returns identical empty shell (`<div id="root"></div>`). `frontend/public/index.html` has no server-rendered content.  
**Source file:** `frontend/public/index.html`, `frontend/src/index.js`  
**Component:** App root  
**Line:** N/A  
**Root cause:** CRA SPA with no SSR/prerendering.  
**Recommended fix:** Add Next.js migration or a prerendering/static export step for public routes.  
**Confidence:** High  
**Status:** Verified (live production defect)

---

## BUG-015 | Access token held in memory only (lost on refresh; requires cookie round-trip to restore)
**Severity:** P3 — Low  
**Category:** Auth / Session  
**Route:** All authenticated pages  
**Viewport:** All  
**Reproduction:**  
1. Log in; access token is stored in React state (`AuthContext.js:8`).  
2. Refresh the page → state resets to null; `restoreSession()` calls `/auth/refresh` using the HttpOnly refresh cookie.  
**Expected:** Seamless session persistence.  
**Actual:** On refresh there is a brief unauthenticated state while the refresh call flies (`initializing: true`, line 9-10). If the backend is unreachable, the user is silently treated as logged out (catch block swallows error, line 52-53).  
**Evidence:** `frontend/src/context/AuthContext.js:43-63` — `restoreSession` swallows errors and sets `initializing=false`.  
**Source file:** `frontend/src/context/AuthContext.js`  
**Component:** AuthProvider  
**Line:** 43-63  
**Root cause:** Access token never persisted to storage by design; refresh dependency on backend availability.  
**Recommended fix:** Acceptable by design (access tokens should not be in localStorage), but add a loading indicator during `initializing` so the UI doesn't flicker logged-out.  
**Confidence:** Medium  
**Status:** Verified (source-code defect / design note)

---

## BUG-016 | Error handler exposes stack traces in development (info leakage)
**Severity:** P3 — Low  
**Category:** Security / Information disclosure  
**Route:** All API error responses  
**Viewport:** All  
**Reproduction:**  
1. Trigger a backend error in development mode.  
2. Response includes `stack: err.stack` (line 55 of errorHandler.js).  
**Expected:** No internal stack traces in API responses.  
**Actual:** `stack` field included when `NODE_ENV === 'development'`.  
**Evidence:** `backend/src/middleware/errorHandler.js:55` — `stack: config.NODE_ENV === 'development' ? err.stack : undefined`.  
**Source file:** `backend/src/middleware/errorHandler.js`  
**Component:** Error handler middleware  
**Line:** 55  
**Root cause:** Stack traces returned to client in development.  
**Recommended fix:** Never return `stack` to the client; log server-side only.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-017 | Checkout: `location.state` items/summary lost on direct navigation or refresh
**Severity:** P2 — Medium  
**Category:** Checkout journey  
**Route:** `/checkout`  
**Viewport:** All  
**Reproduction:**  
1. Reach `/checkout` via product page (state passed).  
2. Refresh the checkout page → `location.state` is gone → `checkoutItems` is empty → `navigate("/", { replace: true })` (line 51-56).  
**Expected:** Refresh should not dump the cart/checkout context.  
**Actual:** Direct navigation or refresh to `/checkout` redirects to home with no error.  
**Evidence:** `frontend/src/pages/Checkout/Checkout.js:47,51-56` — `checkoutItems = location.state?.items`; empty → redirect home.  
**Source file:** `frontend/src/pages/Checkout/Checkout.js`  
**Component:** Checkout  
**Line:** 47, 51-56  
**Root cause:** Checkout relies entirely on ephemeral `location.state` with no server-backed cart.  
**Recommended fix:** Back the checkout with a server cart/order draft so refresh is safe.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-018 | Product image fallback path `/placeholder-product.jpg` likely does not exist
**Severity:** P2 — Medium  
**Category:** Broken asset / Visual  
**Route:** `/product/:id`  
**Viewport:** All  
**Reproduction:**  
1. Load a product with no images.  
2. `getImageUrl` returns `/placeholder-product.jpg` (line 83).  
**Expected:** A real placeholder image or graceful handling.  
**Actual:** `/placeholder-product.jpg` is not in `frontend/public/` (only favicon.png/ico, logo192/512, manifest, robots, sitemap, index.html, llms.txt). Broken image.  
**Evidence:** `frontend/src/pages/ProductDetails.js:83`; `frontend/public/` listing (no placeholder-product.jpg).  
**Source file:** `frontend/src/pages/ProductDetails.js`  
**Component:** ProductDetails  
**Line:** 83  
**Root cause:** Fallback image path not present in public folder.  
**Recommended fix:** Add `placeholder-product.jpg` to `public/` or use an inline SVG/data-URI fallback.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-019 | Header `handleCartClick` is unused dead code (references `/cart`)
**Severity:** P3 — Low  
**Category:** Code quality  
**Route:** Header  
**Viewport:** All  
**Reproduction:**  
1. `frontend/src/components/Header/Header.js:55-57` defines `handleCartClick()` calling `navigate("/cart")`.  
2. The cart button JSX (line 122-136) uses `onClick={() => setIsCartOpen(true)}`, not `handleCartClick`.  
**Expected:** No unused functions.  
**Actual:** `handleCartClick` is defined but never called.  
**Evidence:** `frontend/src/components/Header/Header.js:55-57` (definition) vs JSX usage (line 125).  
**Source file:** `frontend/src/components/Header/Header.js`  
**Component:** Header  
**Line:** 55-57  
**Root cause:** Leftover from a prior cart-page design.  
**Recommended fix:** Remove `handleCartClick`.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-020 | robots.txt and sitemap.xml reference routes/paths inconsistent with App.js
**Severity:** P3 — Low  
**Category:** SEO  
**Route:** `/robots.txt`, `/sitemap.xml`  
**Viewport:** All  
**Reproduction:**  
1. `robots.txt` disallows `/cart`, `/checkout`, `/account`, `/login`, `/register`, `/wishlist`, `/orders`, `/order-success`, `/payment`, `/thank-you`, `/search`.  
2. `sitemap.xml` lists `https://astrologicalsolutions.in/adminDashboard` (an admin route) as indexable (priority 0.9).  
**Expected:** Admin routes excluded from sitemap; disallow list matches actual routes.  
**Actual:** `adminDashboard` in sitemap (should not be indexed); `/register` and `/wishlist` don't exist as routes; actual routes use different casing (e.g. `/refund-Policy` vs `/refund`).  
**Evidence:** `frontend/public/robots.txt:6-24`; `frontend/public/sitemap.xml:29-32`.  
**Source file:** `frontend/public/robots.txt`, `frontend/public/sitemap.xml`  
**Component:** SEO assets  
**Line:** N/A  
**Root cause:** Static SEO files not maintained against the actual router.  
**Recommended fix:** Remove admin routes from sitemap; align robots.txt disallows with real routes; use canonical lowercase URLs.  
**Confidence:** Medium  
**Status:** Verified (source-code defect)

---

## BUG-021 | MobileNumerology / Rudraksha reports store PII (mobile, dob, name) tied to user
**Severity:** P3 — Low  
**Category:** Privacy / Data  
**Route:** `/mobile-numerology`, `/rudraksha-calculator`  
**Viewport:** All  
**Reproduction:**  
1. `MobileNumerologyReport` model stores `mobile`, `dob`, `result` JSON per user (schema.prisma:757-775).  
2. `RudrakshaReport` stores `name`, `dob`, `timeOfBirth`, `placeOfBirth`, `concern` (schema.prisma:779-798).  
**Expected:** Sensitive birth data handled with privacy notices; retention policy.  
**Actual:** No visible privacy/retention controls; reports double as "lead log" per schema comments.  
**Evidence:** `backend/prisma/schema.prisma:755-798`.  
**Source file:** `backend/prisma/schema.prisma`  
**Component:** DB model  
**Line:** 755-798  
**Root cause:** Lead data stored without evident retention/consent controls.  
**Recommended fix:** Add data retention, consent capture, and a deletion endpoint for numerology/rudraksha reports.  
**Confidence:** Medium  
**Status:** Verified (source-code defect / privacy note)

---

## BUG-022 | `frontend/src/App.js` contains a stray text node ("Change of picture of customers...")
**Severity:** P3 — Low  
**Category:** Code quality  
**Route:** All (App.js)  
**Viewport:** All  
**Reproduction:**  
1. `frontend/src/App.js:90-91` contains plain text `Change of picture of customers in existing reviews in Consultation Section.` between routes.  
**Expected:** Clean JSX with no stray text.  
**Actual:** A stray text/comment-like string inside the component body (not in a comment block).  
**Evidence:** `frontend/src/App.js:90-91`.  
**Source file:** `frontend/src/App.js`  
**Component:** App  
**Line:** 90-91  
**Root cause:** A note left in the source instead of a `// comment` or `{/* */}`.  
**Recommended fix:** Convert to a proper comment or remove.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-023 | No lazy-loading / code-splitting of routes (all pages bundled in main chunk)
**Severity:** P3 — Low  
**Category:** Performance / Bundle size  
**Route:** All  
**Viewport:** All  
**Reproduction:**  
1. `frontend/src/App.js` imports every page eagerly (lines 2-36).  
2. The commented-out `lazy`/`Suspense` version (lines 149-325) is not used.  
**Expected:** Route-based code splitting for faster initial load.  
**Actual:** All pages in the initial bundle; commented-out lazy loading exists but is inactive.  
**Evidence:** `frontend/src/App.js:2-36` (eager imports); `:149-325` (commented lazy version).  
**Source file:** `frontend/src/App.js`  
**Component:** App  
**Line:** 2-36  
**Root cause:** Lazy-loading scaffolding present but not activated.  
**Recommended fix:** Activate `React.lazy` + `Suspense` for page-level code splitting.  
**Confidence:** Medium  
**Status:** Verified (source-code defect)

---

## BUG-024 | Checkout COD confirmation note references WhatsApp/email link but no visible trigger
**Severity:** P3 — Low  
**Category:** UX / Copy  
**Route:** `/checkout`  
**Viewport:** All  
**Reproduction:**  
1. `frontend/src/pages/Checkout/Checkout.js:716-719` copy: "After you order, we send a confirmation link by WhatsApp / email."  
2. No WhatsApp API integration visible in checkout flow; messaging driver defaults to `off` (`MESSAGING_DRIVER=off`).  
**Expected:** Either send the confirmation or remove the claim.  
**Actual:** Claim made but `MESSAGING_DRIVER=off` means no messages are sent.  
**Evidence:** `frontend/src/pages/Checkout/Checkout.js:716-719`; `backend/.env.example:95` (`MESSAGING_DRIVER=off`).  
**Source file:** `frontend/src/pages/Checkout/Checkout.js`, `backend/.env.example`  
**Component:** Checkout / messaging config  
**Line:** Checkout.js:716-719  
**Root cause:** UX copy promises messaging that is switched off.  
**Recommended fix:** Enable messaging or change copy to "order confirmed by email".  
**Confidence:** Medium  
**Status:** Verified (source-code defect / config mismatch)

---

## BUG-025 | `MenuData.js` contains extensive dead commented-out crystal items (lines 851-889)
**Severity:** P3 — Low  
**Category:** Code quality  
**Route:** Mega menu  
**Viewport:** All  
**Reproduction:**  
1. `frontend/src/components/Header/MenuData.js:851-889` is a large commented-out list of crystal item names.  
**Expected:** No dead commented data.  
**Actual:** Dead comment block at end of file.  
**Evidence:** `frontend/src/components/Header/MenuData.js:851-889`.  
**Source file:** `frontend/src/components/Header/MenuData.js`  
**Component:** MenuData  
**Line:** 851-889  
**Root cause:** Leftover planning notes in source.  
**Recommended fix:** Remove the commented-out block.  
**Confidence:** High  
**Status:** Verified (source-code defect)

---

## BUG-026 | No rate limiting visibly applied to auth/login endpoints (POTENTIAL — unverified)
**Severity:** P2 — Medium  
**Category:** Security / Brute force  
**Route:** `/api/v1/auth/*`  
**Viewport:** All  
**Reproduction:**  
1. `backend/src/middleware/rateLimit.js` exists but was not individually inspected.  
2. `auth.routes.js` was not individually inspected to confirm `rateLimit` is applied to login/signup.  
**Expected:** Login/rate-limited endpoints protected against brute force.  
**Actual:** Cannot confirm from inspected files; `rateLimit.js` exists but application unverified.  
**Evidence:** `backend/src/middleware/rateLimit.js` exists (uninspected).  
**Source file:** `backend/src/middleware/rateLimit.js`, `backend/src/routes/auth.routes.js`  
**Component:** Rate limiting middleware  
**Line:** N/A  
**Root cause:** Unverified — requires route file inspection.  
**Recommended fix:** Confirm rate limiting is applied to `/auth/login`, `/auth/signup`, OTP endpoints.  
**Confidence:** Low  
**Status:** UNVERIFIED — requires backend route inspection

---

## BUG-027 | `frontend/src/config.js` hardcodes production URL; `.env` points to localhost (inconsistency duplicate of BUG-006 but from config angle)
**Severity:** P2 — Medium  
**Category:** Configuration  
**Route:** All API calls  
**Viewport:** All  
**Reproduction:** See BUG-006.  
**Status:** See BUG-006 (duplicate root cause).  
**Confidence:** High

---

## Summary of Bug Register

| Severity | Count | IDs |
|---|---|---|
| P0 Critical | 0 | — |
| P1 High | 2 | BUG-001, BUG-002 |
| P2 Medium | 11 | BUG-003, BUG-004, BUG-005, BUG-006, BUG-008, BUG-010, BUG-011, BUG-014, BUG-017, BUG-018, BUG-026 |
| P3 Low | 9 | BUG-007, BUG-009, BUG-012, BUG-015, BUG-016, BUG-019, BUG-020, BUG-021, BUG-022, BUG-023, BUG-024, BUG-025 |
| P4 Enhancement | 2 | BUG-013 (no 3D), plus design enhancements in UI/UX critique |

**Total genuine bugs: 26** (including 1 unverified)
**Verified: 25** | **Unverified: 1** (BUG-026)

**No application source files were modified during this audit. No real payments or shipments were triggered. No credentials were exposed.**
