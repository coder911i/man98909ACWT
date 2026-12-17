# SECURITY AUDIT

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
No secrets were extracted or printed. No destructive exploitation performed.

---

## 1. Credentials & Secrets

| Item | Status | Evidence |
|---|---|---|
| `.env` files | NOT in repo (gitignored) | `backend/.gitignore:7-9`, `frontend/.gitignore:16-19` |
| `.env.example` | Present with placeholders only | `backend/.env.example` — all values are `replace_with_...` |
| Hardcoded credentials | None found in inspected source | `auth.controller.js`, `payu.service.js`, `shiprocket.service.js` read env, no literals |
| JWT_SECRET | Placeholder in example; must be ≥32 chars | `env.js:27-39` — throws in production if weak/missing |
| PayU key/salt | Placeholders | `.env.example:29-30` |
| Shiprocket creds | Placeholders | `.env.example:62-63` |
| SMTP creds | Placeholders | `.env.example:41-47` |
| WhatsApp tokens | Commented out placeholders | `.env.example:96-101` |

**Finding:** No secrets committed. Good. But production `.env` is absent — deployment must supply real values externally (never committed).

---

## 2. Authentication & Session

| Mechanism | Implementation | Assessment |
|---|---|---|
| Access token | JWT, 15 min, in response body, frontend memory only | Good — not in localStorage (XSS-resistant) |
| Refresh token | HttpOnly cookie, 7 days, rotated per use | Good — theft-resistant |
| Refresh reuse detection | Replayed/revoked token → revoke ALL user tokens | Strong — detects token theft |
| Password hashing | bcrypt, salt 10 | Adequate |
| Login enumeration protection | Generic "Invalid email or password" for both cases | Good |
| Phone OTP | Optional (off by default); code hash stored, never raw code | Good when enabled |
| Session restore | `/auth/refresh` on page load via HttpOnly cookie | Acceptable; brief unauthenticated window |
| Token revocation | On password/email change and logout | Good |

**Auth findings:** Solid design. Gaps: rate-limit application to login unverified (API-003); no account lockout evident.

---

## 3. Authorization

| Mechanism | Implementation | Assessment |
|---|---|---|
| Role-based | `restrictTo(...roles)` middleware (USER/ASTROLOGER/ADMIN) | Present |
| Route protection | `protect` middleware verifies token + user exists | Present |
| Optional auth | `optionalAuth` for guest-allowed endpoints (checkout, addresses) | Present |
| Admin routes | `/admin/*` — UI-level only; backend enforces per-controller | Backend enforces |

**Assessment:** Role middleware present. Frontend route guards are UI-only (no redirect guard on `/account` — relies on API 401). Not a critical gap but defense-in-depth is lighter on the frontend.

---

## 4. CORS

- Explicit origin allowlist from `FRONTEND_URL` env (comma-separated). No wildcard.
- `credentials: true` for allowlisted origins (required for HttpOnly refresh cookie).
- `/api/v1/payments/payu/*` exempted: `origin: true, credentials: false` (PayU cross-origin form postback — top-level navigation, no cookies).
- Non-allowlisted origin → 403 "Not allowed by CORS".

**Assessment:** Well-implemented CORS. The PayU exemption is correctly scoped (no credentials). No wildcard origin with credentials (which browsers reject).

---

## 5. Security Headers

No security-headers middleware observed in `server.js` (inspected): no `helmet`, no `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy`, `Strict-Transport-Security`.

**Finding (SEC-001):** Missing security headers — P2. Express app applies CORS, json, urlencoded, cookieParser, logging, routes, errorHandler — no `helmet` or custom header middleware.

---

## 6. Input Validation

- Auth: email regex (`EMAIL_PATTERN`), max length 191, password ≥8 chars, not-spaces check, email uniqueness, current-password verification for changes.
- Order: `addressId` required, items non-empty array, productId + integer quantity > 0, `selectedChoiceIds` array check, paymentMethod enum, guest fields required when not logged in.
- Coupon, address, etc.: validation present in controllers (partially inspected).

**Assessment:** Reasonable validation on inspected controllers. N+1/validation depth not fully verified for all 24 controllers.

---

## 7. Injection Risks

- **SQL injection:** Prisma ORM uses parameterized queries — low risk for standard operations.
- **No raw SQL** observed in inspected controllers.
- **XSS:** Product description rendered via `DOMPurify.sanitize` on frontend (`ProductDetails.js:1110-1112`) — good. Blog content rendering not inspected.
- **No eval/`dangerouslySetInnerHTML` without sanitization** in inspected files (ProductDetails uses DOMPurify).

---

## 8. File Upload Security

- `multer` is a dependency. `uploadsStorage.js`, `productVideoStorage.js`, `blogImageStorage.js` exist (uninspected).
- `UPLOADS_DIR` default is `./uploads` inside app (deleted on redeploy); docs warn to set external path.
- `sharp` dependency for image processing.
- Product videos: MP4/WebM up to 50 MB, no conversion (README: "use MP4 (H.264)").

**Finding (SEC-002):** Upload storage/type validation not inspected — potential for malicious file upload (e.g. `.html`/`.svg` with XSS, oversized files, path traversal). Marked unverified.

---

## 9. Rate Limiting

- `express-rate-limit` dependency declared. `middleware/rateLimit.js` exists (uninspected).
- Application to routes not confirmed (auth.routes.js uninspected).

**Finding (SEC-003, unverified):** Cannot confirm rate limiting is applied to `/auth/login`, `/auth/signup`, OTP endpoints. Brute-force risk if not applied.

---

## 10. Webhook Verification

- PayU: response hash verified server-side (`verifyResponseHash`) — good.
- Shiprocket: `x-api-key` header checked against `SHIPROCKET_WEBHOOK_SECRET` — good, but secret is placeholder in example.

---

## 11. Sensitive Logs

- `server.js:64` logs every request method+URL (could include query params with sensitive data — e.g. search tokens, but not passwords which are in body).
- `errorHandler.js:16` logs full `err` (could include internals) — stack hidden from client in production but logged server-side.
- Auth middleware logs only `error.name`, not token (good).

---

## 12. Dependency Vulnerabilities

Not checked (`npm audit` cannot run without node_modules/install). `package.json` dependencies are express, prisma, bcryptjs, jwt, nodemailer, multer, sharp, uuid, cookie-parser, cors, dotenv, express-rate-limit. No lockfile audit performed.

---

## 13. Security Findings Register

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| SEC-001 | P2 | Missing security headers (no CSP, HSTS, X-Frame-Options, X-Content-Type-Options) | `server.js` — no helmet/header middleware |
| SEC-002 | P2 (unverified) | File-upload type/size validation not inspected (multer, sharp) | `uploadsStorage.js`, `productVideoStorage.js` uninspected |
| SEC-003 | P2 (unverified) | Rate limiting on auth/login endpoints not confirmed | `rateLimit.js` uninspected; `auth.routes.js` uninspected |
| SEC-004 | P3 | Request URL logging may include sensitive query parameters | `server.js:64` |
| SEC-005 | P3 | Stack traces returned to client in development | `errorHandler.js:55` |
| SEC-006 | P3 | Frontend route guards are UI-only (no redirect guard on /account) | `App.js` — /account renders regardless; relies on API 401 |
| SEC-007 | P2 | Production `.env` absent — real PayU/Shiprocket/SMTP creds must be injected externally; risk of test-mode payments in prod | `.env.example` placeholders; `PAYU_MODE=test` default |

**No secrets exposed. No real PayU/Shiprocket calls made. No credentials printed.**
