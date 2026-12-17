# RECOMMENDED IMPLEMENTATION ROADMAP

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
All recommendations are for the implementing agent — nothing was modified during this audit.

---

## Phase 0 — Stabilisation (P0/P1 blockers)

| # | Action | Severity | Files involved |
|---|---|---|---|
| 0.1 | Add `.env` (frontend + backend) with real values; never commit | P1 | `frontend/.env`, `backend/.env` |
| 0.2 | Install dependencies (`npm install` in frontend + backend) | P1 | `package.json` both |
| 0.3 | Set up MySQL database; run Prisma migrations | P1 | `backend/prisma/schema.prisma`, migrations |
| 0.4 | Configure real PayU merchant key/salt; flip `PAYU_MODE=production` before launch | P2 | `backend/.env` |
| 0.5 | Configure real Shiprocket credentials + webhook secret | P2 | `backend/.env` |
| 0.6 | Configure real SMTP credentials | P3 | `backend/.env` |

---

## Phase 1 — Critical Fixes (P1/P2)

| # | Action | Severity | Files involved |
|---|---|---|---|
| 1.1 | Resolve API base URL conflict (`.env` vs `config.js`) | P1 | `frontend/.env`, `frontend/src/config.js` |
| 1.2 | Add `/cart` route and 404 catch-all route | P2 | `frontend/src/App.js` |
| 1.3 | Fix CartDrawer.js — remove 162 lines of commented-out dead code | P2 | `frontend/src/components/Cart/CartDrawer.js` |
| 1.4 | Fix Newsletter SUBSCRIBE button — add onClick handler | P3 | `frontend/src/components/Footer/Footer.js` |
| 1.5 | Create missing placeholder images (`/placeholder-product.jpg`, `/placeholder.png`) | P2 | `frontend/public/` |
| 1.6 | Replace Pinterest hotlinked images with owned/licensed assets | P2 | `frontend/src/components/Header/MenuData.js` |
| 1.7 | Add security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options) | P2 | `backend/server.js` (helmet or custom middleware) |
| 1.8 | Verify rate limiting on `/auth/login`, `/auth/signup`, OTP endpoints | P2 | `backend/middleware/rateLimit.js`, `backend/src/routes/auth.routes.js` |
| 1.9 | Add `alt` text to all images; label coupon input and quantity +/- buttons | P2 | `frontend/src/components/` |
| 1.10 | Fix mega menu keyboard accessibility (desktop hover→click/Enter) | P2 | `frontend/src/components/Header/Header.js` |
| 1.11 | Add `aria-live` regions for cart/coupon/form dynamic updates | P2 | `frontend/src/context/`, `frontend/src/components/` |
| 1.12 | Add `:focus-visible` focus-ring styles | P3 | `frontend/src/index.css` |
| 1.13 | Add `prefers-reduced-motion` media query | P3 | `frontend/src/index.css` |

---

## Phase 2 — 3D Experience & Performance (P3/P4)

| # | Action | Severity | Files involved |
|---|---|---|---|
| 2.1 | Implement cinematic 3D hero (Three.js / @react-three/fiber) with reduced-motion fallback | P4 | `frontend/src/pages/Home/Home.js`, new 3D component |
| 2.2 | Add route-based code splitting (React.lazy/Suspense) for 38 routes | P3 | `frontend/src/App.js` |
| 2.3 | Remove redundant carousel lib (swiper vs react-slick) | P3 | `frontend/package.json` |
| 2.4 | Remove or activate unused GSAP/framer-motion | P3 | `frontend/package.json`, source |
| 2.5 | Add consistent `loading="lazy"` + `srcset`/`sizes` on all images | P3 | `frontend/src/components/` |
| 2.6 | Add JSON-LD structured data (Product, Organization, BreadcrumbList, FAQ) | P3 | `frontend/src/pages/` |
| 2.7 | Add canonical URLs + Twitter cards | P3 | `frontend/src/pages/` |
| 2.8 | Reconcile font stack (source vs live) | P2 | `frontend/public/index.html`, `frontend/src/index.css` |

---

## Phase 3 — Backend Hardening (P2/P3)

| # | Action | Severity | Files involved |
|---|---|---|---|
| 3.1 | Soft-delete orders + restore stock/coupon on admin delete | P2 | `backend/src/controllers/order.controller.js` |
| 3.2 | Add CSRF protection to state-changing routes | P3 | `backend/middleware/csrf.js` |
| 3.3 | Add file-upload type/size validation (multer + sharp) | P2 | `backend/middleware/uploadsStorage.js`, `productVideoStorage.js` |
| 3.4 | Hide stack traces in development (log only, don't return) | P3 | `backend/src/middleware/errorHandler.js` |
| 3.5 | Add frontend route guards (redirect to login on 401 for /account) | P3 | `frontend/src/App.js` + ProtectedRoute wrapper |
| 3.6 | Add backend integration tests (supertest) | P2 | `backend/tests/` (new) |
| 3.7 | Add frontend unit/RTL tests for cart, checkout, auth | P2 | `frontend/src/**/*.test.js` (new) |

---

## Phase 4 — Polish & Launch (P3/P4)

| # | Action | Severity |
|---|---|---|
| 4.1 | Add CI/CD pipeline (GitHub Actions: lint, test, build) | P3 |
| 4.2 | Add E2E tests (Cypress/Playwright) for critical flows | P3 |
| 4.3 | Add accessibility audit with axe-core / axe-linter | P3 |
| 4.4 | Add Lighthouse CI budget (LCP < 2.5s, CLS < 0.1) | P3 |
| 4.5 | Add sitemap.xml auto-generation + robots.txt tuning | P3 |
| 4.6 | Add 3D model assets (.glb) for key products | P4 |
| 4.7 | Add product video lightbox on main image click | P3 |

---

## Estimated effort (implementing agent to size)

- Phase 0: 1–2 days (env, install, DB, credentials)
- Phase 1: 3–5 days (route fixes, dead code, images, security headers, a11y)
- Phase 2: 4–6 days (3D hero, code splitting, performance, SEO)
- Phase 3: 3–5 days (backend hardening, tests)
- Phase 4: 2–3 days (CI/CD, E2E, Lighthouse)

**Total: ~13–21 days** (implementing agent to confirm)

**No source code was modified during this audit. All changes above are recommendations only.**
