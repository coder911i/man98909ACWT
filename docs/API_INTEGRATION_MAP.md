# API INTEGRATION MAP — AstroLogical Solutions

**Base URL:** `/api/v1` · **Code state:** `ecc0be4`
**Totals:** 29 route files, **153 endpoints** (67 GET, 45 POST, 19 DELETE, 16 PUT, 6 PATCH)

Auth legend: `public` = no session · `user` = `protect` · `admin` = `protect` + `restrictTo('ADMIN')` · `optional` = `optionalAuth`

---

## 1. Internal API surface

| Mount | File | Endpoints | Auth | Purpose |
|---|---|---|---|---|
| `/auth` | `auth.routes.js` | 11 | public / user | signup, login, Google sign-in, OTP, refresh, logout, password and login change, `/me` |
| `/orders` | `order.routes.js` | 14 | mixed | create, my-orders, cancel, reschedule, address update, invoice PDF + meta, tracking, admin list/bulk-delete/tracking/shiprocket/email-logs |
| `/payments` | `payment.routes.js` | 4 | public / user | PayU init, callback, status, webhook |
| `/products` | `product.routes.js` | 8 | mixed | list with filters, single, admin create/update/delete |
| `/products/:id/images` | `productImage.routes.js` | 4 | admin | upload, list, reorder, delete |
| `/products/:id/video` | `productVideo.routes.js` | 4 | admin | upload/replace, get, delete |
| `/products/:id/options` | `productOption.routes.js` | 4 | mixed | option groups and choices |
| `/products/:id/faqs` | `productFaq.routes.js` | 4 | mixed | product FAQs |
| `/products/:id/reviews` | `productReviewRoutes` | 3 | mixed | product reviews |
| `/reviews` | `review.routes.js` | 5 | mixed | review moderation |
| `/categories` `/subcategories` | `category.routes.js` | 8 | mixed | catalogue taxonomy |
| `/coupons` | `coupon.routes.js` | 7 | mixed | validate, list, admin CRUD |
| `/addresses` | `address.routes.js` | 5 | optional / user | address book + guest address |
| `/users` | `user.routes.js` | 5 | user / admin | profile, admin user list |
| `/consultations` | `consultation.routes.js` | 16 | mixed | services, consultants, availability, booking, admin management |
| `/vaidik-vidhya` | `vaidikVidhya.routes.js` | 3 | public / admin | course content and submissions |
| `/product-on-demand` | `productOnDemand.routes.js` | 4 | optional / admin | custom requests |
| `/rudraksha` | `rudraksha.routes.js` | 5 | public / user | calculator, report save, admin rules |
| `/numerology` | `mobileNumerology.routes.js` | 5 | public / user | report generation, admin rules |
| `/mobile-number-requests` | `mobileNumberRequest.routes.js` | 4 | mixed | number suggestions |
| `/blogs` | `blog.routes.js` | 6 | mixed | blog CRUD + images |
| `/contact` | `contact.routes.js` | 3 | public / admin | contact submissions |
| `/announcements` | `announcement.routes.js` | 5 | public / admin | top-bar messages |
| `/settings` | `settings.routes.js` | 4 | public / admin | store settings, checkout charges |
| `/newsletter` | `newsletter.routes.js` | 4 | public / admin | subscribe, unsubscribe, admin list |
| `/wishlist` | `wishlist.routes.js` | 4 | user | list, ids, add, remove |
| `/courier` | `shiprocket.routes.js` | 6 | mixed | rates, create shipment, tracking, webhook |
| `/health` | `index.js` | 1 | public | service + DB round-trip |

**Note:** Shiprocket is mounted at `/courier`, not `/shiprocket` — Shiprocket rejects webhook URLs containing its own name.

---

## 2. External integrations

| Service | Purpose | Code | Credentials (names) | State |
|---|---|---|---|---|
| **PayU** | UPI / cards / netbanking / wallets, COD advance | `payu.service.js`, `payment.controller.js` | `PAYU_MODE`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_SURL`, `PAYU_FURL` | Wired; hash verified server-side; refund API **not** wired |
| **Shiprocket** | Rates, serviceability, AWB, tracking | `shiprocket.service.js`, `shiprocketWebhook.controller.js` | `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, pickup location/postcode, default weight/dimensions | Wired, incl. webhook |
| **Google Identity** | Sign-in + 5% first-login coupon | `googleAuth.service.js`, `/auth/google` | `GOOGLE_CLIENT_ID`, `REACT_APP_GOOGLE_CLIENT_ID` | Code complete; **BLOCKED** on client ID |
| **GA4** | Traffic and e-commerce events | `frontend/src/utils/analytics.js` | `REACT_APP_GA4_ID` | Code complete; **BLOCKED** on measurement ID |
| **SMTP** | Transactional email | `notification.service.js` | `SMTP_HOST/PORT/SECURE/USER/PASS/FROM`, `ADMIN_EMAIL` | Wired; `EmailLog` records sends |
| **SMS / OTP** | Phone verification | `sms.service.js`, `otp.service.js` | provider credentials in env | Wired; console driver outside production |
| **WhatsApp** | Customer support | `WhatsAppButton`, footer links (`wa.me`) | none | **Link only** — no bot, no Business API |

---

## 3. Integration rules observed in the code

1. Secrets are read from `config/env.js`; nothing is hardcoded in the frontend.
2. PayU webhook validates the hash before mutating an order.
3. Shiprocket webhook is idempotent on shipment id.
4. Missing-table errors (P2021) return 503 with a migration hint instead of a stack trace.
5. Failed uploads never leave temp files behind (fixed in `ecc0be4`).

---

## 4. Frontend ↔ backend contract

| Concern | Rule |
|---|---|
| Base URL | `frontend/src/config.js` → absolute API URL, no proxy |
| Auth header | `Authorization: Bearer <accessToken>` from `AuthContext` |
| Refresh | HttpOnly cookie + `POST /auth/refresh`, `credentials: "include"` |
| Response shape | `{ success, message, data }`; clients return `{ ok, status, ...body }` |
| Errors | `{ success: false, message }` with a matching HTTP status; UI shows `message` |
| Money | Server computes; client displays only |
