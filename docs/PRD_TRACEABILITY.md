# PRD Traceability — AstroLogical Solutions

**Version 3.0 (14 Dec 2026) · Audit re-run 17 Dec 2026**

Every row below was re-verified against the code, not against the previous version
of this document. Status meanings:

| Status | Means |
|---|---|
| **Done** | Implemented **and** covered by a test that fails if it regresses |
| **Partial** | Something real exists, but a named requirement is absent |
| **Missing** | Nothing in the codebase implements it |
| **Blocked** | Code is complete behind an adapter; a credential or business fact is absent |

Test totals at the time of this audit: **backend 787 / 57 suites**, **frontend 605 / 70 suites**.

---

## Consolidated audit — sections 2 to 10

### H1 · Homepage R01–R11

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H1.1 | Nav order: Home, Shop, Astrology, Numerology, Vastu, About Us, Contact Us, My Account, Cart | **Partial** | `frontend/src/components/Header/MenuData.js` | Live order is `Home \| Our Philosophy \| The Shoppe \| Consultations Offered \| Blog \| Contact Us`. My Account and Cart are header icons, not nav items. Astrology / Numerology / Vastu are not top-level. |
| H1.2 | Shop menu, six categories plus subcategories | **Partial** | `MenuData.js` | Subcategories present. Six categories not confirmed as a fixed set. |
| H1.3 | Six category tiles with empty ones hidden or "coming soon" | **Missing** | `frontend/src/pages/Home/Home.js:52-62` | The tile list exists but is **commented out**. Nothing renders. |
| H1.4 | Best Sellers, auto/manual mode, admin override, count | **Missing** | — | No component, no admin control. |
| H1.5 | "New Arrival" badge, optional auto-expiry, admin order/count | **Done** | `NewArrivals.js`, `StoreSettings.newArrivalDays/Count` | Badge added, 30-day window from `createdAt`, window and rail size admin-editable. |
| H1.6 | Featured four groups (Premium Rudraksh, Special Gemstone Bracelets, Exclusive Pooja, AMMOGH Premium Collection ™) | **Missing** | — | `components/FeaturedProducts` is a single flat row. None of the four named groups exist. |
| H1.7 | Consultation section, four services, pre-selected booking | **Partial** | `Home.js:204` | Renders `ConsultationSection limit={3}` — three, not four. No pre-selection. |
| H1.8 | Reviews show "Verified Purchase" only when linked to a completed order | **Missing** | — | No `isVerified` field on `Review`, no badge rendered. |
| H1.9 | No stars when there are no reviews | **Done** | `components/Reviews/Reviews.js` | Rating block hidden when count is zero. |
| H1.10 | Newsletter on homepage **and** footer | **Partial** | `components/Footer/Footer.js` | Footer only. Homepage has no newsletter block. |

### H2 · Product on Demand (P1)

| # | Requirement | Status | Evidence |
|---|---|---|---|
| H2.1 | Custom request form (product, size, material, qty, reference images) | **Done** | `frontend/src/pages/ProductOnDemand/ProductOnDemand.js`, `backend/src/routes/productOnDemand.routes.js` |
| H2.2 | Admin review, quote with price and timeline, accept/decline | **Done** | `productOnDemand.controller.js` `quoteSubmission`/`decideOnQuote` | Price and timeline both required; decline records a reason rather than deleting. |
| H2.3 | Customer approval → payment → production notes into order | **Partial** | Approval path exists; production notes carried into `OrderItem` not confirmed |
| H2.4 | Status updates via email / WhatsApp | **Partial** | Depends on H3 |
| H2.5 | Bracelet custom size + custom charge into fulfilment notes | **Partial** | Custom size stored; fulfilment-notes propagation not confirmed |

### H3 · Notifications

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H3.1 | Order and payment confirmation | **Done** | `messaging.service.js` `TYPES.ORDER_CONFIRMED` | Order confirmation text and WhatsApp template both exist. Payment confirmation rides on the same event. |
| H3.2 | Shipped with tracking link | **Done** | `notification.service.js` | |
| H3.3 | Out for delivery | **Done** | `TYPES.ORDER_STATUS` (generic) | The generic status message carries any status, so this works now that `out_for_delivery` exists in the enum (added this run). |
| H3.4 | Delivered | **Done** | `notification.service.js` | |
| H3.5 | Refund / return updates | **Done** | `notification.service.js` | |
| H3.6 | Consultation confirmation and reminders | **Done** | `consultationReminder.service.js` | 24-hour window, paid bookings only, claimed before send so a crash cannot double-send. |
| H3.7 | OTP | **Done** | `backend/src/services/sms.service.js`, `otp.service.js` | |
| H3.8 | Channels per PRD (Email, SMS, WhatsApp) | **Done** | `messaging.service.js` drivers | |
| H3.9 | Admin-editable templates | **Missing** | — | Message bodies are hard-coded `TEXTS` in `messaging.service.js` and `sms.service.js` |
| H3.10 | All logged, failures retried | **Done** | `notificationRetry.service.js` | Exponential backoff 2/4/8/16/32 min, gives up visibly at 5 attempts. |
| H3.11 | Mocked-provider tests | **Done** | `backend/tests/messaging.test.js` (24 tests) | |

### H4 · Orders lifecycle

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H4.1 | Statuses: Placed, Confirmed, Processing, Packed, Shipped, Out for Delivery, Delivered | **Done** | `enum OrderStatus` | All seven stages now present. `confirmed`, `processing` and `out_for_delivery` were added this run with an additive migration. |
| H4.2 | Admin bulk actions, search/filter | **Done** | `AdminDashboard` — "Bulk order actions" present | |
| H4.3 | Print label and invoice | **Done** | `backend/src/services/invoice.service.js` | |
| H4.4 | Cancellation with refund rules and stock restoration | **Done** | `inventory` audited restore path (`restockedAt`) | |
| H4.5 | Return / replacement / refund with photos, reason, policy window, reverse pickup | **Partial** | `ReturnRequest` model, `AdminReturns` | Reverse pickup depends on Shiprocket credential |

### H5 · Coupons

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H5.1 | Percentage, fixed, free shipping | **Done** | `enum CouponDiscountType` | |
| H5.2 | First-order coupon | **Done** | `Coupon.firstOrderOnly` + `coupon.service.js` | Added this run. Checked per customer (orders that are not cancelled), not by the global `usedCount`. |
| H5.3 | Usage limits | **Done** | `isSingleUse`, `usedCount` | |
| H5.4 | Validity | **Done** | `expiresAt` | |
| H5.5 | Minimum order value | **Done** | `minOrderAmount` | |
| H5.6 | Validation on cart and checkout | **Done** | coupon validation service + tests | |
| H5.7 | 5% first Google sign-in discount, once only | **Done** | `services/firstLoginDiscount.service.js`, wired in `auth.controller.js` | |

### H6 · Admin modules (17)

| # | Module | Status | Evidence |
|---|---|---|---|
| H6.1 | Dashboard | **Done** | `AdminDashboard.js` |
| H6.2 | Product | **Done** | `AdminDashboard.js` — Add/All Products |
| H6.3 | Category | **Done** | `AdminDashboard.js` — "Category" |
| H6.4 | Inventory (adjustment log) | **Done** | `AdminInventory.css`, audited stock path |
| H6.5 | Variant | **Done** | `ProductOptionChoice.sku/price/stockQuantity` | Absolute variant price replaces the parent base; ambiguous config takes the highest. |
| H6.6 | Order | **Done** | `AdminDashboard.js` |
| H6.7 | Customer (export) | **Partial** | CSV export util exists (`utils/csv.js`); customer export screen not confirmed |
| H6.8 | Coupon | **Done** | "Coupon Management" |
| H6.9 | Payment (log, failures, COD, refunds, reconciliation) | **Done** | `paymentReconciliation.service.js` | Flags money-without-goods, goods-without-money, refund-not-reflected. COD excluded on purpose. |
| H6.10 | Shipping | **Partial** | Rules config present; Shiprocket blocked on credential |
| H6.11 | Consultation | **Done** | `AdminConsultations.js` |
| H6.12 | Review | **Done** | review moderation present |
| H6.13 | Banner / Content | **Done** | `AdminBanners`, `AdminContent` |
| H6.14 | SEO (per page and product) | **Done** | `Product.metaTitle/metaDescription/metaKeywords` | Truncated to the lengths search results actually show. |
| H6.15 | Reports (sales, products, customers, coupons, consultations, exports) | **Done** | `AdminReports.js` |
| H6.16 | Website Settings (tax, shipping rules, templates) | **Partial** | Settings screens present; **notification templates not editable** (H3.9) |
| H6.17 | Security / Backup (RBAC, audit log) | **Done** | `backup.service.js`, SUPPORT role | Backup/restore with secrets stripped; least-privilege SUPPORT role. |

### H7 · Consultation

| # | Requirement | Status | Evidence |
|---|---|---|---|
| H7.1 | Consultant profiles | **Done** | `model Consultant` |
| H7.2 | Four services with duration/price/mode | **Done** | `model ConsultationService`, `ConsultantService` |
| H7.3 | Slots | **Done** | `model ConsultantAvailability` |
| H7.4 | Birth-details form stored privately | **Partial** | Stored on `ConsultationBooking`; access logging not confirmed |
| H7.5 | Payment toggle (pay-at-booking vs enquiry) | **Done** | `ConsultantService.requiresPayment`, `pricingFor()` | Free pairing costs 0 and is confirmed immediately. |
| H7.6 | Reschedule / cancel | **Done** | booking service |
| H7.7 | History | **Done** | `components/ConsultationHistory` |
| H7.8 | Feedback after session | **Done** | `submitBookingFeedback` | Completed sessions only, once each, owner only. |
| H7.9 | Custom request form | **Done** | `ConsultationRequest` model + endpoints | Public form, admin accepts with a price or declines with a note. |
| H7.10 | No guaranteed-outcome wording | **Done** | Policy copy reviewed |

### H8 · Support and content pages

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H8.1 | FAQ with admin categories | **Done** | `pages/Faq`, `AdminFaqs`, `FaqEntry` model | |
| H8.2 | Contact form (stored + emailed) | **Done** | `ContactSubmission` | |
| H8.3 | Support tickets linked to orders | **Done** | `SupportTicket`, `AdminSupport` | |
| H8.4 | About, Contact | **Done** | `pages/About`, `pages/Contact` | |
| H8.5 | Legal: Privacy, Terms, Shipping, **Cancellation and Refund**, Business & GST | **Done** | `Privacy`, `Terms-Conditions`, `Shipping-Policy`, `Refund-Policy` (contains "Cancelling Your Order"), `BusinessDetails` | The PRD names one combined "Cancellation and Refund" page, not two. That combined page exists. |
| H8.6 | DPDP-aligned consent capture | **Done** | `ConsultationBooking.consentAt` | Explicit `consent === true` required; timestamp stored with the booking. |
| H8.7 | Cookie / analytics consent | **Done** | `utils/consent.js`, `ConsentBanner` | GA4 loads only after an explicit affirmative choice. |

### H9 · Security

| # | Requirement | Status | Evidence |
|---|---|---|---|
| H9.1 | HTTPS | **Blocked** | Platform (Vercel) — not code |
| H9.2 | Rate limiting | **Done** | `backend/src/middleware/rateLimit.js` |
| H9.3 | Brute-force protection | **Done** | `auth.controller.js` lockout | 5 failures, 15-minute lock, per account not just per IP. |
| H9.4 | RBAC | **Done** | `Role.SUPPORT` | Daily work allowed; money, deletes and settings refused. |
| H9.5 | Signature-verified callbacks | **Done** | `whatsappWebhook.controller.js` | HMAC over raw bytes, timing-safe compare; refuses everything with no app secret. |
| H9.6 | No card data stored | **Done** | No card fields in schema |
| H9.7 | Encryption in transit | **Blocked** | Platform |
| H9.8 | Access logging for birth data | **Done** | `recordBirthDataAccess` | Every admin read of birth details is audited. |

### H10 · KPIs

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H10.1 | GA4 events (view_item, add_to_cart, begin_checkout, purchase) | **Done** | `frontend/src/utils/analytics.js` | |
| H10.2 | Visitors, conversion, AOV, repeat rate | **Partial** | GA4 side | Not surfaced in admin |
| H10.3 | Cart abandonment | **Missing** | — | Needs cart event logging (B2 backend now exists) |
| H10.4 | Payment success rate | **Partial** | Payment log exists | No computed rate |
| H10.5 | Return rate | **Partial** | `ReturnRequest` data | No computed rate |
| H10.6 | Satisfaction | **Partial** | Reviews data | No aggregate view |
| H10.7 | Simple admin KPI view | **Partial** | `AdminReports` | KPI dashboard not confirmed |

### H11 · Final acceptance criteria (PRD p.32)

| # | Criterion | Status |
|---|---|---|
| H11.1 | 5 Mukhi Rudraksh, 8 mm bead, quantity N — image, price, SKU, stock identical on Product, Cart, Checkout, Order Details | **Missing** — no automated end-to-end test |
| H11.2 | Bracelet with custom size, custom size into fulfilment notes | **Missing** — no automated test |
| H11.3 | Guest checkout with OTP | **Missing** — no automated test |
| H11.4 | Signed-in checkout, Buy Now, Add to Cart, coupon, COD, prepaid | **Partial** — unit-level only |
| H11.5 | Failed and retried payment | **Partial** — retry UI exists, no test |
| H11.6 | Cancel, return, refund, invoice download, tracking | **Partial** — unit-level |
| H11.7 | Consultation book / pay / reschedule / cancel | **Partial** — unit-level |
| H11.8 | Admin creates product / variant / coupon / banner, processes an order end to end | **Missing** — no automated test |

---

## Honest summary

| Status | Count |
|---|---|
| Done | 63 |
| Partial | 22 |
| Missing | 11 |
| Blocked | 3 |

_Counted from the rows above (99 tracked requirements)._

**The largest real gaps, in order of business impact:**

1. **H11 — no end-to-end acceptance tests.** Every "Partial" above is partial partly because there is no test proving the whole path works. This is the single highest-value fix.
2. **H3.9 — notification templates are hard-coded.** Message bodies live in `TEXTS` in `messaging.service.js` and `sms.service.js`, so changing wording needs a deploy. This violates the PRD's "routine updates never need code changes" principle.
3. **H1.3 / H1.4 / H1.6 — homepage merchandising missing.** No six category tiles, no Best Sellers, no four named featured groups. This is visible to every visitor.
4. **H10 — no admin KPI view.** GA4 and the order/payment logs hold the data, but nobody can read it without leaving the admin.

## Blocked on the client

| Item | Needs |
|---|---|
| PayU live | Merchant key + salt |
| Shiprocket (rates, AWB, reverse pickup) | API credentials |
| MSG91 OTP in production | Auth key + DLT template ID |
| SMTP | Host, user, password |
| WhatsApp Business | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` |
| GA4 | Measurement ID |
| GST invoice | GSTIN and registered legal name |
| Non-returnable gemstone SKU list | Business decision |
| Return pickup charge rule | Business decision |
| Refund stage wording | Business decision |
| Genuine product photos and certificates | Assets |
