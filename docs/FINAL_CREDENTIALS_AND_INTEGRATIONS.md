# FINAL CREDENTIALS & INTEGRATIONS

Everything needed to take this build from "code complete" to "live". Derived from the actual code — every variable below is read by the running application, not aspirational.

**Rule applied throughout:** a missing credential disables that one capability and nothing else. No integration is faked, and no provider response is simulated in production paths.

---

## 1. Summary — what to send, in one go

| # | Provider | Needed for | Blocking what | Status |
|---|---|---|---|---|
| 1 | **PayU** | Card/netbanking/UPI payments | Live payments, refunds | ❌ not configured |
| 2 | **Shiprocket** | Shipment creation, AWB, tracking | Shipping, tracking | ❌ not configured |
| 3 | **Google Identity** | Google sign-in | Google login | ❌ not configured |
| 4 | **SMTP** | Order/invoice emails | All transactional email | ❌ not configured |
| 5 | **MSG91** | Phone OTP | OTP verification | ❌ not configured |
| 6 | **WhatsApp Business API** | Order notifications | WhatsApp messages | ❌ not configured |
| 7 | **GA4** | Analytics | Traffic/conversion data | ❌ not configured |
| 8 | **MySQL** | The database | Everything | ❌ not configured |
| 9 | **Business identity** | GST invoice | Tax invoice compliance | ❌ **GSTIN + legal name missing** |

---

## 2. PayU — payments

| Variable | Purpose |
|---|---|
| `PAYU_MODE` | `test` or `live`. Anything else must be treated as unconfigured. |
| `PAYU_MERCHANT_KEY` | Merchant key from the PayU dashboard |
| `PAYU_MERCHANT_SALT` | Salt used for the payment hash — **secret** |
| `PAYU_CLIENT_ID` / `PAYU_CLIENT_SECRET` | OAuth credentials for the refund/status APIs |
| `PAYU_SURL` | Success callback URL |
| `PAYU_FURL` | Failure callback URL |

- **Callbacks required:** `POST /api/v1/payments/payu/success` and `/failure` on the public backend host.
- **Hash verification:** implemented server-side; without the salt every payment is rejected rather than accepted.
- **Refunds:** the repository has **no PayU refund API call**. Refunds are recorded as `order.refundRequired` and processed manually by an admin. If automated refunds are wanted, the PayU refund API credentials above are already sufficient — it is a code task, not a credential task.
- **Verification:** make one live ₹1 test payment, confirm the order moves to `paid` and the webhook is idempotent (replay it; the order must not double).

## 3. Shiprocket — shipping

| Variable | Purpose |
|---|---|
| `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD` | API login |
| `SHIPROCKET_PICKUP_LOCATION` | Pickup nickname configured in Shiprocket |
| `SHIPROCKET_PICKUP_POSTCODE` | Pickup pincode (serviceability + rates) |
| `SHIPROCKET_WEBHOOK_SECRET` | Verifies inbound tracking webhooks |
| `SHIPROCKET_DEFAULT_LENGTH_CM` / `_BREADTH_CM` / `_HEIGHT_CM` / `_WEIGHT_KG` | Fallback parcel dimensions when a product has none |

- **Webhook required:** `POST /api/v1/shipping/webhook` on the public backend host, secret configured in the Shiprocket panel.
- **Verification:** create one real shipment, confirm the AWB is stored and a tracking webhook updates the order status.

## 4. Google Identity — sign-in

| Variable | Purpose |
|---|---|
| `GOOGLE_CLIENT_ID` (backend) | Verifies the ID token server-side |
| `REACT_APP_GOOGLE_CLIENT_ID` (frontend) | Renders the button; **must be the same value** |

- **Authorised origins:** the Vercel preview domain **and** the production domain must both be listed in the Google Cloud console.
- **Verification:** sign in on the preview; a first-time account should also receive the single-use 5% welcome coupon.

## 5. SMTP — transactional email

| Variable | Purpose |
|---|---|
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | Server |
| `SMTP_USER` / `SMTP_PASS` | Credentials — **secret** |
| `SMTP_FROM` | From address (should match the sending domain's SPF/DKIM) |

Covers order confirmation, invoice delivery and status emails. **Verification:** place a test order and confirm the email arrives and the invoice PDF opens.

## 6. MSG91 — phone OTP

| Variable | Purpose |
|---|---|
| `MSG91_AUTH_KEY` | API key — **secret** |
| `MSG91_OTP_TEMPLATE_ID` | Approved DLT template |
| `SMS_DRIVER` / `MESSAGING_DRIVER` | Selects the live driver; anything else keeps OTP disabled |
| `PHONE_OTP_REQUIRED` | Whether phone verification is mandatory at checkout |

- **India requirement:** the DLT template must be approved before any SMS is delivered.
- **Verification:** request an OTP on the preview and confirm receipt + successful validation.

## 7. WhatsApp Business API

| Variable | Purpose |
|---|---|
| `WHATSAPP_ACCESS_TOKEN` | Meta system-user token — **secret** |
| `WHATSAPP_PHONE_NUMBER_ID` | Sending number |
| `WHATSAPP_API_VERSION` | Graph API version |
| `WHATSAPP_TEMPLATE_ORDER_CONFIRMED` / `_ORDER_STATUS` / `_COD_CONFIRM` | Approved template names |
| `WHATSAPP_TEMPLATE_LANGUAGE` | Template locale (e.g. `en`) |

- All three templates must be approved by Meta before messages send.
- **Verification:** place an order and confirm the confirmation template is delivered.

## 8. GA4

| Variable | Purpose |
|---|---|
| `REACT_APP_GA4_ID` | Measurement ID (`G-XXXXXXX`) |

Events already wired: page views, add-to-cart, begin-checkout, purchase. **Verification:** open the preview, use GA4 Realtime, confirm events land.

## 9. Database

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Full MySQL connection string (Prisma) |
| `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASS` | Individual parts, used by backup/ops scripts |

**Pending migrations that must run before the matching code goes live — in this order:**

1. `20261216120000_add_newsletter_and_wishlist`
2. `20261216140000_add_material_and_bracelet_sizes`
3. `20261216160000_add_audit_logs`
4. `20261216180000_add_return_requests`

All four are additive. **Running code before its migration produces silent gaps** (audit rows and return requests simply fail), not visible errors — so migrate first, then deploy.

## 10. Business identity — the one non-API blocker

| Item | Status | Source |
|---|---|---|
| Brand name | ✅ **Astro Logical Solutions** | footer / terms |
| Registered office | ✅ **Shiva Aangan, Bachan Singh Colony, Lane No 9, Muzaffarnagar, Uttar Pradesh 251001** | terms + contact (consistent) |
| Support email | ✅ **support@astrologicalsolutions.in** | footer / contact |
| Website | ✅ **astrologicalsolutions.in** | canonical tags |
| **Seller GSTIN** | ❌ **missing** | nowhere in the repository |
| **Legal entity name** | ❌ **missing** | never stated (Pvt Ltd / LLP / proprietorship unknown) |

The invoice prints the registered office already. GSTIN and legal name are read from `INVOICE_SELLER_GSTIN` and `INVOICE_SELLER_LEGAL_NAME`; **when unset the line is omitted rather than placeholdered.** A GSTIN carries a checksum and is issued by the GST Council — it cannot be derived, so none was generated.

**To finish tax compliance:** send the GSTIN and the exact registered legal name. That is the entire remaining gap.

## 11. Remaining infrastructure

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Signs access/refresh tokens — **secret**, must be strong and stable (rotating it logs everyone out) |
| `JWT_ACCESS_EXPIRATION` / `JWT_REFRESH_EXPIRATION` | Token lifetimes |
| `ADMIN_EMAIL` | Seed/first admin |
| `FRONTEND_URL` | Used in email links and CORS |
| `CDN_URL` | Public base for product images |
| `UPLOADS_DIR` | Where product media is written |
| `COOKIE_DOMAIN` | Must cover the preview domain for auth cookies to work there |

---

## 12. Vercel preview configuration

`vercel.json` at the repository root already builds the frontend:

```json
{ "installCommand": "npm install --prefix frontend",
  "buildCommand": "CI=false npm run build --prefix frontend",
  "outputDirectory": "frontend/build" }
```

- **Frontend env vars** (`REACT_APP_*`) must be set in the Vercel project for the preview to reach a backend at all.
- **The backend cannot run on Vercel as-is** — it is a long-lived Express server with a MySQL connection, file uploads and cron-style jobs. It needs a Node host (VPS/Railway/Render). The preview will show the UI and any API calls will fail until `FRONTEND_URL` points at a running backend.
- **Do not** put backend secrets in Vercel's frontend environment — `REACT_APP_*` values are compiled into the public bundle.

---

## 13. Verification checklist (run once credentials arrive)

1. `npx prisma migrate deploy` — all four migrations, in order
2. Backend starts; `GET /api/v1/health` returns ok
3. One ₹1 PayU payment → order `paid`, webhook replay does not duplicate
4. One Shiprocket shipment → AWB stored, tracking webhook updates status
5. Google sign-in on the preview → account created, coupon issued
6. Test order → confirmation email + invoice PDF opens
7. OTP request → SMS received and validated
8. WhatsApp order confirmation delivered
9. GA4 Realtime shows page_view, add_to_cart, purchase
10. Inventory edit → row appears in `audit_logs`
11. Return request on a delivered order → admin approval restores stock
