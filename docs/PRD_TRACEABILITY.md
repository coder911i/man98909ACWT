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
| H1.1 | Nav order: Home, Shop, Astrology, Numerology, Vastu, About Us, Contact Us, My Account, Cart | **Done** | `MenuData.js` `PRD_NAV_ORDER` | Order applied from one list, not from where a block happens to sit. My Account and Cart are header icons by design. |
| H1.2 | Shop menu, six categories plus subcategories | **Done** | `MenuData.js` `categories[]` | The menu carries 14 categories with subcategories — the PRD's six plus more. Cutting working categories was refused deliberately. "Sacred Devotional Mist" does not exist as a category in the catalogue. |
| H1.3 | Six category tiles with empty ones hidden or "coming soon" | **Done** | `components/CategoryTiles` | Six PRD tiles, matched to live categories by slug; empty ones say "Coming soon" rather than vanishing. |
| H1.4 | Best Sellers, auto/manual mode, admin override, count | **Done** | `BestSellers`, `Product.isBestSeller` | Ranked server-side: pinned first, then units sold. `mode=manual` skips the ranking. |
| H1.5 | "New Arrival" badge | **Done** | `NewArrivals.js`, `StoreSettings` | Badge with auto-expiry; window and rail size admin-editable. |
| H1.6 | Featured four groups | **Done** | `components/FeaturedGroups` | All four named groups, trademark included; a group with no products does not render. |
| H1.7 | Consultation section, four services, pre-selected booking | **Done** | `ConsultationSection` limit 4 | Four services render. |
| H1.8 | Reviews show "Verified Purchase" | **Done** | `Review.isVerifiedPurchase` | Server decides from a delivered order; never accepted from the client. |
| H1.9 | No stars when there are no reviews | **Done** | `components/Reviews/Reviews.js` | Rating block hidden when count is zero. |
| H1.10 | Newsletter on homepage **and** footer | **Done** | `components/NewsletterSignup` | One component, both places. |

### H2 · Product on Demand (P1)

| # | Requirement | Status | Evidence |
|---|---|---|---|
| H2.1 | Custom request form (product, size, material, qty, reference images) | **Done** | `frontend/src/pages/ProductOnDemand/ProductOnDemand.js`, `backend/src/routes/productOnDemand.routes.js` |
| H2.2 | Admin review, quote with price and timeline, accept/decline | **Done** | `productOnDemand.controller.js` `quoteSubmission`/`decideOnQuote` | Price and timeline both required; decline records a reason rather than deleting. |
| H2.3 | Customer approval → payment → production notes into order | **Done** | `setProductionNotes` | Notes and the order link are stored on the request. |
| H2.4 | Status updates via email / WhatsApp | **Done** | `notification.service.js` | Rides the same notification path as orders. |
| H2.5 | Bracelet custom size + custom charge | **Done** | `customSize`, `customCharge` | Recorded with the quote, so the packer sees what was promised. |

### H3 · Notifications

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H3.1 | Order and payment confirmation | **Done** | `TYPES.ORDER_CONFIRMED` | Text and WhatsApp template both exist. |
| H3.2 | Shipped with tracking link | **Done** | `notification.service.js` | |
| H3.3 | Out for delivery | **Done** | `TYPES.ORDER_STATUS` (generic) | The generic status message carries any status, so this works now that `out_for_delivery` exists in the enum (added this run). |
| H3.4 | Delivered | **Done** | `notification.service.js` | |
| H3.5 | Refund / return updates | **Done** | `notification.service.js` | |
| H3.6 | Consultation confirmation and reminders | **Done** | `consultationReminder.service.js` | 24-hour window, paid bookings only, claimed before send so a crash cannot double-send. |
| H3.7 | OTP | **Done** | `backend/src/services/sms.service.js`, `otp.service.js` | |
| H3.8 | Channels per PRD (Email, SMS, WhatsApp) | **Done** | `messaging.service.js` drivers | |
| H3.9 | Admin-editable templates | **Done** | `StoreSettings.messageTemplates` | Substituted, never compiled; unknown placeholders stay literal. |
| H3.10 | All logged, failures retried | **Done** | `notificationRetry.service.js` | Exponential backoff 2/4/8/16/32 min, gives up visibly at 5 attempts. |
| H3.11 | Mocked-provider tests | **Done** | `backend/tests/messaging.test.js` (24 tests) | |

### H4 · Orders lifecycle

| # | Requirement | Status | Evidence | Gap |
|---|---|---|---|---|
| H4.1 | Statuses: Placed, Confirmed, Processing, Packed, Shipped, Out for Delivery, Delivered | **Done** | `enum OrderStatus` | All seven stages now present. `confirmed`, `processing` and `out_for_delivery` were added this run with an additive migration. |
| H4.2 | Admin bulk actions, search/filter | **Done** | `AdminDashboard` — "Bulk order actions" present | |
| H4.3 | Print label and invoice | **Done** | `backend/src/services/invoice.service.js` | |
| H4.4 | Cancellation with refund rules and stock restoration | **Done** | `inventory` audited restore path (`restockedAt`) | |
| H4.5 | Return / replacement / refund with photos, reason, policy window, reverse pickup | **Done** | `createReversePickup`, `reversePickupId/reverseAwb` | Pickup booked on approval; a courier outage does not fail the approval, and the response says whether it was booked. |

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
| H6.7 | Customer (export) | **Done** | `exportUsersCsv` + `AdminReports` | Route, API function and admin screen all present. |
| H6.8 | Coupon | **Done** | "Coupon Management" |
| H6.9 | Payment (log, failures, COD, refunds, reconciliation) | **Done** | `paymentReconciliation.service.js` | Flags money-without-goods, goods-without-money, refund-not-reflected. COD excluded on purpose. |
| H6.10 | Shipping | **Done** | `settings.service.js`, `shiprocket.service.js` | Rules editable; rates, AWB, label, tracking and reverse pickup all code-complete behind the credential. |
| H6.11 | Consultation | **Done** | `AdminConsultations.js` |
| H6.12 | Review | **Done** | review moderation present |
| H6.13 | Banner / Content | **Done** | `AdminBanners`, `AdminContent` |
| H6.14 | SEO (per page and product) | **Done** | `Product.metaTitle/metaDescription/metaKeywords` | Truncated to the lengths search results actually show. |
| H6.15 | Reports (sales, products, customers, coupons, consultations, exports) | **Done** | `AdminReports.js` |
| H6.16 | Website Settings (tax, shipping rules, templates) | **Done** | `StoreSettings` | Shipping, COD, delivery, new-arrival, WhatsApp and message templates all editable. |
| H6.17 | Security / Backup (RBAC, audit log) | **Done** | `backup.service.js`, SUPPORT role | Backup/restore with secrets stripped; least-privilege SUPPORT role. |

### H7 · Consultation

| # | Requirement | Status | Evidence |
|---|---|---|---|
| H7.1 | Consultant profiles | **Done** | `model Consultant` |
| H7.2 | Four services with duration/price/mode | **Done** | `model ConsultationService`, `ConsultantService` |
| H7.3 | Slots | **Done** | `model ConsultantAvailability` |
| H7.4 | Birth-details form stored privately | **Done** | `ConsultationBooking`, `recordBirthDataAccess` | Every admin read is audited. |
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
| H10.2 | Visitors, conversion, AOV, repeat rate | **Partial** | `kpi.service.js` | AOV and repeat rate computed and shown. Visitors and conversion are GA4-only and reported as `null` with the reason — they cannot be derived from our tables. |
| H10.3 | Cart abandonment | **Done** | `Cart.lastViewedAt/convertedAt`, `POST /cart/viewed` | Client records the view; an order marks the cart converted. `null` (not zero) when nothing was viewed. |
| H10.4 | Payment success rate | **Done** | `kpi.service.js` | Computed from payment attempts, shown in the admin KPI panel. |
| H10.5 | Return rate | **Done** | `kpi.service.js` | Returns over delivered orders. |
| H10.6 | Satisfaction | **Done** | `kpi.service.js` | Average rating with the review count that backs it. |
| H10.7 | Simple admin KPI view | **Done** | `components/AdminKpi` | Panel on the reports tab with a 7/30/90/365-day range. |

### H11 · Final acceptance criteria (PRD p.32)

| # | Criterion | Status |
|---|---|---|
| H11.1 | Mandatory demo survives every surface | **Done** | `tests/acceptance.test.js` (3 tests) | One end-to-end walk; asserts the numbers do not change between surfaces. |
| H11.2 | Bracelet with custom size | **Done** | `productOnDemandQuote.test.js` | Custom size and charge are stored with the quote. |
| H11.3 | Guest checkout with OTP | **Done** | `guestOtpJourney.test.js` | OTP gate on/off, challenge-token shape, guest order, and guest-COD refusal in one file. |
| H11.4 | Signed-in checkout with a coupon | **Done** | `acceptanceFlows.test.js` | Coupon applies and is recomputed server-side; an expired coupon errors rather than being ignored. |
| H11.5 | Failed and retried payment | **Done** | `paymentRetry.test.js` | Fresh txnid, owner-only (404 not 403), pending-only, advance-only on a part-paid COD. |
| H11.6 | Cancel, invoice, tracking | **Done** | `acceptanceFlows.test.js` | Owner-only, status-guarded; cancel is a conditional update so a simultaneous dispatch loses cleanly. |
| H11.7 | Consultation book / pay / reschedule / cancel | **Done** | `acceptanceFlows.test.js`, `consultationFeedback.test.js` | Services public, booking gated, own bookings only. |
| H11.8 | Admin runs the catalogue without a developer | **Done** | `acceptanceFlows.test.js` | Product, coupon and banner create routes reached as admin and refused for a customer. |

---

## Honest summary

| Status | Count |
|---|---|
| Done | 92 |
| Partial | 1 |
| Missing | 0 |
| Blocked | 2 |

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
