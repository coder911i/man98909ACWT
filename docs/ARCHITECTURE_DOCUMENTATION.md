# ARCHITECTURE DOCUMENTATION — AstroLogical Solutions

**Verified against:** commit `ecc0be4`, live production probes on 2026-12-15
**Hosting:** Hostinger (frontend + backend + MySQL). Vercel is not part of the runtime.

---

## 1. Deployment topology

| Layer | Where | How it runs | Evidence |
|---|---|---|---|
| Frontend | `astrologicalsolutions.in` | CRA `build/` contents at the document root, served by Apache/LiteSpeed | live `/robots.txt` and `/sitemap.xml` match `frontend/public/` byte-for-byte; `frontend/.htaccess` |
| Backend | `astrologicalsolutions.astrologicalsolutions.in` | Node 20 + Express under PM2, fork mode, port 5000 | `backend/ecosystem.config.js`; README "Deployment with PM2" |
| Database | Hostinger MySQL | Prisma client over `DATABASE_URL` | live `/api/v1/health` → `{"database":{"status":"UP","latencyMs":37}}` |
| Uploads | `UPLOADS_DIR` outside the app folder | files written by the API, served statically | README: `/home/<account>/domains/<domain>/nodejs/uploads` |
| Control panel | **Hostinger hPanel** | Node.js app config, env vars, Git, file manager | README names hPanel explicitly |

**Domain split:** apex = storefront, subdomain = API. The frontend reaches the API by absolute URL (`frontend/src/config.js`), with no reverse proxy or rewrite in between.

---

## 2. Frontend

| Concern | Implementation |
|---|---|
| Build | Create React App (`react-scripts build`) → `build/` |
| Routing | `react-router-dom` v7, `BrowserRouter`; routes declared in `src/App.js` |
| State | `AuthContext` (in-memory access token + HttpOnly refresh cookie), `CartContext` |
| API layer | 27 modules in `src/api/*`, each a thin `fetch` wrapper returning `{ ok, status, ...body }` |
| i18n | `i18next` with `en` and `hi` resources in `src/i18n.js` |
| 3D | `src/three/` — `capabilities.js` (WebGL / reduced-motion / device tier), `heroScene.js` (Three.js), `Hero3D` component loads it via dynamic `import()` |
| Analytics | `src/utils/analytics.js` — GA4 via `REACT_APP_GA4_ID`, router page views, e-commerce events |
| SEO | `react-helmet-async`, `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt` |
| Tests | 38 suites / 402 tests; Jest config in `package.json` maps ESM-only packages (`react-router/dom`, `swiper`, `ckeditor5`) to resolvable entries |

### Static-hosting gotcha (must not be lost)

`frontend/.htaccess` sits **outside** `public/`, so `npm run build` does **not** copy it into `build/`. Every deploy must place `.htaccess` in the document root separately, or SPA deep links and the HTTPS redirect break.

The file does three things: force HTTPS + non-www, rewrite unknown paths to `index.html`, and set one-year cache headers for static assets.

---

## 3. Backend

```
src/
├── routes/        29 files, 153 endpoints, mounted in routes/index.js under /api/v1
├── controllers/   27 — request validation + response shaping only
├── services/      28 — business logic (pricing, payments, shipping, engines, storage)
├── middleware/    auth, role, rateLimit, csrf, tempFileStorage, errorHandler
├── models/        single Prisma client export
└── config/        env.js validates required variables at boot
```

| Concern | Implementation |
|---|---|
| Auth | JWT access token (15 m) + rotating refresh token hashed in `refresh_tokens`, delivered as an HttpOnly cookie |
| Authorisation | `protect` + `restrictTo('ADMIN')` on every privileged route; hiding a button is never the control |
| Validation | Controller-level; `config/env.js` refuses to boot without a strong `JWT_SECRET` |
| Rate limiting | `express-rate-limit` profiles for auth, refresh, COD confirmation |
| Uploads | multer to a temp file, validated by header sniffing, then moved to `UPLOADS_DIR` |
| Errors | central `errorHandler`; Prisma P2021 (missing table) surfaces as 503 with a migration hint |
| Process | PM2 fork mode, single instance — cluster mode would multiply Prisma engines on shared hosting |

---

## 4. Calculation engines

| Engine | Location | Input → output | Deterministic |
|---|---|---|---|
| Rudraksha recommendation | `services/rudraksha/` (`engine.js`, `moon.js`, `data.js`) | birth details → moon sign → recommended Mukhi | yes, rule tables only |
| Mobile numerology | `services/mobileNumerology/` (`engine.js`, `rules.defaults.js`, service) | phone number → digit sums → report | yes |
| Order pricing | `services/orderItemPricing.js` | cart lines + options → unit price, line total | yes, server-side authority |
| Coupon validation | `services/coupon.service.js` | coupon + cart → discount or rejection | yes |
| PIN serviceability | `services/pincode.service.js` | PIN → delivery charge / estimate | depends on Shiprocket data |
| Frontend totals mirror | `src/utils/checkoutTotals.js`, `orderPricing.js` | display-only mirror of server pricing | never authoritative |

No engine invents a formula: all use the rule data committed in the repository.

---

## 5. Data flow — a checkout, end to end

1. Customer adds to cart (`CartContext`, client only)
2. Checkout posts line items + address; the server **reprices** from `products` rows
3. Coupon validated server-side; delivery charge from `pincode.service`; COD fee from `StoreSettings`
4. `Order` + `OrderItem` + `OrderItemOption` created in one transaction, `orderNumber` assigned
5. Payment: PayU hosted checkout (hash computed server-side) or COD with optional advance
6. Webhook verifies the hash, marks `Payment` and `Order` paid, decrements stock
7. Shiprocket creates the shipment; AWB and tracking events flow back through `/courier/webhook`
8. Invoice PDF is generated on demand from the order row

---

## 6. Known architectural gaps

| Gap | Consequence |
|---|---|
| No staging environment verified | every change is either local or production |
| No audit log table | privileged writes are unattributable |
| No wallet/ledger tables | a stored-value wallet would need new schema |
| WhatsApp is a link, not a bot | PRD requirement N-02 unmet |
| Refund API not wired to the gateway | refunds are recorded, not executed |
