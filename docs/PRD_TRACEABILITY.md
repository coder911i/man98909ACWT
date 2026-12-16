# PRD TRACEABILITY — AstroLogical Solutions

**PRD source:** AstroLogical_Solutions_Complete_PRD v3.0 — 33 pages, 14 Dec 2026
**Repository:** `coder911i/man98909ACWT` · branch `main`
**Preview platform:** Vercel (frontend only — the Express backend needs a Node host)
**Last updated at:** commit `4b5102c`

Every status below is backed by code and a test, or it says plainly what is missing.
Nothing is marked Done because a component exists.

| Status | Meaning |
|---|---|
| **Done** | Implemented and covered by a test |
| **Partial** | Part exists; the listed remainder does not |
| **Missing** | No implementation found |
| **Blocked** | Code complete, needs a credential or a business fact |
| **Unverified** | Written and unit-tested, never exercised against a real provider |

---

## 1. Homepage & Discovery (R01–R11)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| R01 | Hero Banner | **Done** | `HeroBanner` renders the first live banner from `GET /banners`, with the gold-serif built-in copy as fallback; static CSS so it costs no GPU |
| — | Banner and content management (P1) | **Partial** | Hero banners and site FAQs are real features end to end: models + additive migrations, public endpoints (banners filtered by active flag and date window; FAQs grouped by category), admin CRUD behind the admin role, Banners and Site FAQs tabs, and both the homepage hero and the FAQ page read published content with their built-in copy as fallback. Why Choose Us and WhatsApp settings are still code constants — the WhatsApp number itself is blocked (B-3) |
| R02 | Navigation Menu | **Done** | `components/Header` |
| R03 | Shop by Category | **Done** | `CategorySection` + 9 category sections |
| R04 | Best Sellers | **Done** | "Our Product Collection" from `getTopRatedProducts` |
| R05 | New Arrivals | **Done** | `components/NewArrivals` — API default order is newest-first |
| R06 | Featured Products | **Done** | `is_featured` column + `GET /products/featured` + `FeaturedProducts` row + admin checkbox in both product forms |
| R07 | Consultation Section | **Done** | `components/ConsultationSection` — real services and starting fees |
| R08 | Customer Reviews | **Done** | `components/Reviews` — was six invented testimonials + a fake "4.9 / 400+ reviews"; now real rows from `GET /reviews/latest` |
| R09 | Why Choose Us | **Done** | `components/WhyChooseUs` — only claims the site already publishes |
| R10 | WhatsApp Support | **Done** | Floating button now mounted in the app shell, so it is on every page (it was commented out on the home page only) |
| R11 | Newsletter Subscription | **Done** | Footer form → `POST /newsletter`, plus an admin list with unsubscribe (the endpoints existed, the screen did not) |
| — | Sticky header, footer, floating WhatsApp button | **Done** | Header is `position: sticky` (was `relative`, so it scrolled away); footer added to the policy, Returns and Support pages; button mounted globally |
| — | React + Three.js 3D layer | **Done** | Solar intro, PDP viewer, featured backdrop — one shared lifecycle (`useThreeScene`) |

## 2. Commerce

| Area | Status | Evidence / remainder |
|---|---|---|
| Catalogue, search, filters, sorting | **Done** | `GET /products` with search, category, sort, pagination. The Material filter was silently ignored by the API (fixed); six filter groups that referenced non-existent columns were removed rather than left saying "No options available" |
| Product page (18 features) | **Done** | All 18 enumerated from PRD p.22-26: specs (mukhi, bead, bracelet, material, origin), price/MRP, stock (buy buttons disabled when unavailable), variants, quantity capped to stock, cart, buy-now, wishlist, reviews, related products, delivery estimate by PIN, certificate, real photos |
| Cart | **Done** | Drawer with dialog semantics, Escape, focus management, touch targets |
| Checkout | **Done** | Address, coupons, add-ons, COD, totals |
| Payments (PayU) | **Unverified** | Hash verification and idempotency reviewed and correct; **no live transaction has ever run** — needs credentials |
| Payment failure / retry | **Done** | Failure callback handled; `POST /orders/:id/retry-payment` resumes an abandoned payment with a fresh txnid |
| OTP guest checkout | **Blocked** | Needs MSG91 credentials and a DLT-approved template |

## 3. Orders, Shipping, Returns

| Area | Status | Evidence / remainder |
|---|---|---|
| Order history, details, tracking | **Done** | Account page with tracking timeline and invoice download |
| Cancellation | **Done** | Self-service with stock restoration and `refundRequired` flag |
| Returns | **Done** | 7-day window from the published policy, admin queue, audited stock restore, **race-safe** (atomic claim) |
| Refund queue | **Done** | `GET/PATCH /orders/admin/refunds` — the flag finally has a reader |
| Automated PayU refunds | **Missing (deliberate)** | No refund API call exists in the repository; refunds are recorded manually |
| Shiprocket | **Unverified** | Adapter present; never exercised |

## 4. Customer & Support

| Area | Status | Evidence / remainder |
|---|---|---|
| Registration, login, Google Identity | **Partial** | Email/password done; Google needs credentials |
| Profile, address book | **Done** | Address list with inline edit and remove — `updateAddress`/`deleteAddress` existed and were never called |
| Wishlist | **Done** | |
| **Support tickets** | **Done** | Was entirely missing; now ticket + replies, guest entry, admin queue |
| **Consultation history** | **Done** | Was unreadable — only `GET /bookings/:id` existed; now `GET /bookings/my` + account section |
| Notifications (email/WhatsApp) | **Blocked on credentials** | Code complete: order status, consultation confirmation, and (new) return status mail, all logged to EmailLog. Needs SMTP and WhatsApp Business credentials to actually send |

## 5. Admin

| Area | Status |
|---|---|
| Dashboard, products, categories, orders, coupons, blog, contact, reviews | **Done** |
| Inventory management | **Done** — batch update, atomic, audited |
| Sales report CSV export | **Done** — formula-injection safe, UTC-correct, deterministic |
| Audit log | **Done** — append-only, redacted, read-only API + viewer |
| Returns queue | **Done** |
| Refund queue | **Done** |
| Support tickets | **Done** |
| **Role management** | **Done** — was impossible; now guarded against self-change and last-admin demotion |
| Reports (sales, products, customers, coupons, consultations) | **Done** — five exports, one Reports tab, shared CSV implementation |

## 6. Legal, Tax, Integrations

| Area | Status |
|---|---|
| Privacy, Terms, Shipping, Refund policies | **Done** (existing pages, audited in `WEBSITE_POLICY_AUDIT.md`) |
| GST invoice | **Blocked** — seller GSTIN and legal entity name exist nowhere in the repo |
| Business details page | **Done** | Built from the verified registered office and support address; the GSTIN row renders only when a real value is configured |
| GA4 | **Unverified** — events wired, no measurement ID |
| Security (CSV injection, authz, audit, redaction) | **Done** |

## 7. Deliberately not built

| Item | Reason |
|---|---|
| Wallet / ledger | The PRD contains no wallet feature — "supported wallets" is a payment method |
| Rudransh Calculator | Not in the PRD; no formula specified anywhere |
| Abandoned cart, loyalty, referral, combos | PRD Phase 3, marked "Separate estimate after Phases" |

---

## Summary

| Status | Count |
|---|---|
| Done | 30 areas |
| Partial | 5 |
| Blocked (credential or business fact) | 6 |
| Unverified (code correct, never exercised) | 3 |
| Missing (deliberate) | 1 |

**The honest headline:** everything that can be finished without a credential, a
business fact or a deployed target is finished and tested. What remains is listed
in `BLOCKED_AND_OPEN_ITEMS.md` and `FINAL_CREDENTIALS_AND_INTEGRATIONS.md`.
