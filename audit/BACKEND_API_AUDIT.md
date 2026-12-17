# BACKEND API AUDIT

**Astrological Solutions — Forensic QA Audit**
Backend: Node.js/Express + Prisma ORM + MySQL
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Base URL (source): `https://astrologicalsolutions.astrologicalsolutions.in/api/v1` (`frontend/src/config.js`)
Live API: not directly tested (no database/.env; real PayU/Shiprocket calls prohibited)

---

## 1. API Route Inventory (mounted under `/api/v1`)

Source: `backend/src/routes/index.js`

| Mount | Route file | Domain |
|---|---|---|
| `/auth` | `auth.routes.js` | signup, login, OTP send/verify, refresh, logout, change password/login, getMe, auth config |
| `/orders` | `order.routes.js` | create, my orders, all orders (admin), delete, tracking, shipment, COD confirm, email logs, timeline |
| `/payments` | `payment.routes.js` | PayU success/failure postbacks (surl/furl) |
| `/categories` | `category.routes.js` | category CRUD |
| `/products` | `product.routes.js` | product CRUD |
| `/products/:productId/images` | `productImage.routes.js` | product images |
| `/products/:productId/video` | `productVideo.routes.js` | product video |
| `/products/:productId/options` | `productOption.routes.js` | product option groups |
| `/products/:productId/faqs` | `productFaq.routes.js` | product FAQs |
| `/options` | `optionGroup.routes.js` | option groups |
| `/products/:productId/reviews` | `productReview.routes.js` | product reviews |
| `/reviews` | `review.routes.js` | reviews |
| `/coupons` | `coupon.routes.js` | coupon CRUD |
| `/addresses` | `address.routes.js` | address CRUD |
| `/users` | `user.routes.js` | user management |
| `/contact` | `contact.routes.js` | contact form |
| `/blogs` | `blog.routes.js` | blog CRUD |
| `/vaidik-vidhya` | `vaidikVidhya.routes.js` | Vaidik Vidhya submissions |
| `/product-on-demand` | `productOnDemand.routes.js` | product on demand requests |
| `/consultations` | `consultation.routes.js` | consultation services/bookings |
| `/announcements` | `announcement.routes.js` | announcement messages |
| `/settings` | `settings.routes.js` | store settings (checkout charges) |
| `/numerology` | `mobileNumerology.routes.js` | numerology reports |
| `/mobile-number-requests` | `mobileNumberRequest.routes.js` | mobile number customization requests |
| `/rudraksha` | `rudraksha.routes.js` | rudraksha calculator reports |
| `/courier` | `shiprocket.routes.js` | Shiprocket webhook (mounted as /courier, not /shiprocket) |
| `/health` | `index.js` | health check with real DB round-trip |

**Total API route families: ~27**

---

## 2. Controllers Inspected (source read)

| Controller | Lines | Inspected | Key findings |
|---|---|---|---|
| `auth.controller.js` | 505 | Yes | JWT + refresh cookie rotation, phone OTP optional, generic login errors, password change revokes all tokens |
| `order.controller.js` | 460 | Yes | Create order, my/all orders, admin delete (bulk max 200), tracking, Shiprocket shipment creation, COD confirm |
| `payment.controller.js` | 72 | Yes | PayU success/failure postbacks, hash verification delegation, consultation postback share |
| `product.controller.js` | 893 | Partially (first 100 lines) | Slug generation, category/subcategory validation, review summaries batched |
| Other 20 controllers | — | No | Not individually read |

---

## 3. Services Inspected (source read)

| Service | Lines | Inspected | Key findings |
|---|---|---|---|
| `payu.service.js` | 77 | Yes | SHA-512 request/response hash, hosted-checkout form fields, SURL/FURL validation |
| `shiprocket.service.js` | 201 | Yes | Token caching (9-day), adhoc order creation, serviceability check, AWB tracking, ShiprocketError class |
| Others (20) | — | No | Not individually read |

---

## 4. Middleware Inspected (source read)

| Middleware | Lines | Key findings |
|---|---|---|
| `auth.js` | 95 | `protect` (401 on missing/invalid token, user existence check) and `optionalAuth` (guest-allowed) |
| `role.js` | 21 | `restrictTo(...roles)` — 403 if role mismatch |
| `errorHandler.js` | 59 | Prisma error mapping (P2002/P2025/P2003), JWT error handling, stack hidden in production |
| `csrf.js`, `rateLimit.js`, `tempFileStorage.js` | — | Not read |

---

## 5. Authentication & Session Design

- **Access token:** short-lived (JWT_ACCESS_EXPIRATION=15m), returned in JSON response body, held in frontend memory only (never localStorage).
- **Refresh token:** long-lived (7d), HttpOnly cookie, rotated on each use, reuse detection revokes all user tokens (theft signal).
- **Phone OTP:** optional (PHONE_OTP_REQUIRED=false); when on, customers must verify phone before session; admin/astrologer exempt.
- **Password:** bcrypt salt 10. Login returns generic "Invalid email or password" (no enumeration).
- **Email change / password change:** require current password, revoke all refresh tokens.

**Strengths:** Refresh-token rotation + reuse detection; HttpOnly cookie; generic auth errors; token revocation on password/email change.

**Gaps (source-derived, unverified against running instance):**
- Rate limiting application to `/auth/login` not confirmed (rateLimit.js exists, uninspected).
- No brute-force lockout evident in inspected auth controller (reliance on middleware).

---

## 6. Payment (PayU) Audit — CODE-LEVEL ONLY (no real transactions)

- **Flow:** Frontend auto-submits a hidden POST form to PayU hosted checkout (`payu.PAYMENT_URL`) with `key`, `txnid`, `amount`, `productinfo`, `firstname`, `email`, `phone`, `surl`, `furl`, `hash`.
- **Hash:** SHA-512 over `key|txnid|amount|productinfo|firstname|email|||||||||||salt` (11 empty UDF slots).
- **Postback:** PayU POSTs to `/api/v1/payments/payu/success` or `/failure`; server verifies response hash (salt|status|[11 pipes]|email|firstname|productinfo|amount|txnid|key), then updates order status.
- **CORS:** `/api/v1/payments/payu/*` paths exempted from origin allowlist (credentials:false, origin:true) so PayU's cross-origin form postback works (server.js:32-34).
- **Mode:** `PAYU_MODE=test` default → `test.payu.in` (sandbox). Production requires `PAYU_MODE=production` + real merchant key/salt.
- **Config placeholders:** `PAYU_MERCHANT_KEY=replace_with_payu_merchant_key`, `PAYU_MERCHANT_SALT=replace_with_payu_merchant_salt` — not set in repo (`.env` gitignored).
- **Advance/COD:** COD orders can pay an advance online via PayU; balance collected on delivery.

**Security notes:** Hash verified server-side on postback (not trusted from client). SURL/FURL validated as present before creating the payment request. No real payment was triggered (per restrictions).

---

## 7. Shipping (Shiprocket) Audit — CODE-LEVEL ONLY (no real shipments)

- **Auth:** Login to Shiprocket API with `SHIPROCKET_EMAIL`/`SHIPROCKET_PASSWORD`, bearer token cached 9 days, auto-refresh on 401/403.
- **Order creation:** `/orders/create/adhoc` with billing/shipping address, order items, payment method, default weight/dimensions from env.
- **Serviceability:** `/courier/serviceability/?` for PIN-code delivery days (used at checkout).
- **Tracking:** `/courier/track/awb/{awb}`.
- **Webhook:** Mounted at `/courier` (not `/shiprocket` — because Shiprocket rejects URLs containing "shiprocket"/"kartrocket"/"sr"/"kr"). Verified via `SHIPROCKET_WEBHOOK_SECRET` in `x-api-key` header.
- **Config placeholders:** all Shiprocket creds are `replace_with_...` in `.env.example`; not set in repo.

No real shipment was created (per restrictions).

---

## 8. Backend Defects

| ID | Defect | Severity | Evidence |
|---|---|---|---|
| API-001 | PayU default test mode + placeholder credentials | P2 | `.env.example:28-34`; production may process test payments if env not flipped |
| API-002 | Shiprocket credentials not configured (placeholders) | P2 | `.env.example:62-67`; `shiprocket.service.js:47-49` throws 500 if missing |
| API-003 | Rate limiting application to auth endpoints unverified | P2 | `rateLimit.js` exists but uninspected; `auth.routes.js` uninspected |
| API-004 | Admin order hard-delete (no soft delete / stock restore) | P2 | `order.controller.js:177-233` — delete/deleteMany cascade, stock & coupon not returned |
| API-005 | Bulk delete capped at 200 but still destructive | P3 | `order.controller.js:220-222` |
| API-006 | Error handler returns stack in development | P3 | `errorHandler.js:55` |
| API-007 | Prisma query engine in "library" mode with tokio worker cap (hosting constraint) | P3 | `schema.prisma:1-14` comment; `db.js` uninspected |
| API-008 | No real database/.env in repo — backend not runnable from clone alone | P3 | `.env` gitignored; no `.env` present |
| API-009 | Consultation & shop orders share PayU surl/furl (single pair) | P3 | `payment.controller.js:23-27` — txnid prefix "CON" distinguishes |
| API-010 | CSRF middleware existence unconfirmed applied to state-changing routes | P3 | `csrf.js` uninspected |

**No backend API endpoint was live-tested** (no database, no `.env`, real PayU/Shiprocket calls prohibited). All backend findings are code-level/static.
