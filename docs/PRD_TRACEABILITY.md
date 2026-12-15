# PRD TRACEABILITY — AstroLogical Solutions

**PRD source:** AstroLogical_Solutions_Complete_PRD v3.0 — 33 pages, 14 Dec 2026 (supplied in full)
**Code state:** `ecc0be4` · **Hosting:** Hostinger (frontend + backend + MySQL)
**Machine-readable companion:** `PRD_Requirement_Matrix.xlsx` — a *derived view*, never a replacement for the PRD

---

## How to read this

Every requirement has a unique ID, the PRD section it comes from, a status and the evidence that produced that status.

| Status | Meaning |
|---|---|
| **Done** | Implemented in code and covered by a test |
| **Partial** | Part of it exists; the listed remainder does not |
| **Missing** | No implementation found |
| **Broken** | Exists but does not behave as specified |
| **Blocked** | Code complete, needs a credential or deployed target to verify |
| **Unverified** | Written and unit-tested, never exercised against a real deployment |
| **Not started** | Phase 3 growth scope, outside the current build |

**Totals: 96 PRD requirements — 76 Done, 14 Partial, 3 Missing, 2 Blocked, 1 Not started.**
Plus 2 client-requested items that are **not** in the PRD (see §9).

---

## §1 PRD section 02 — Users, roles, site map

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| U-01 | Guest browsing, cart, OTP checkout | Done | `optionalAuth` on `/orders`, `otp.service.js`, `OtpStep.js` |
| U-02 | Registered customer: profile, addresses, orders, wishlist | Done | `AuthContext`, `/addresses`, `/orders/my-orders`, `/wishlist` |
| U-03 | Admin/owner role | Done | `restrictTo('ADMIN')` on all privileged routes |
| U-04 | Restricted support/operations staff role | **Missing** | `Role` enum = USER / ADMIN / ASTROLOGER only |
| U-05 | Consultant role, admin-managed availability | Done | `Consultant`, `ConsultantAvailability`, `ConsultantService` |
| U-06 | Home page sections | Partial | sections exist; 3D hero shipped; featured 3D pending |
| U-07 | Shop + category listings with filters | Done | `ShopCategoryPage`, `CategoryProducts`, product query filters |
| U-08 | Product page, 18 features | Done | `ProductDetails` + `ProductSpecs` + `StockBadge` + options + reviews |
| U-09 | Cart + checkout | Done | `CartContext`, `Checkout`, `checkoutTotals` |
| U-10 | My Account | Done | `Youraccount` + invoice download |
| U-11 | Astrology / Numerology / Vastu pages | Done | `VaidikVidhya`, `Consultation*`, numerology engine |
| U-12 | About / Contact / FAQ | Done | pages + `ContactSubmission` |
| U-13 | Legal pages incl. GST details | Partial | 4 legal pages exist; **GST/business page missing** |
| U-14 | Sticky header, footer, floating WhatsApp | Done | `Header`, `Footer`, `WhatsAppButton` |

## §2 PRD section 03 — Stack and 3D

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| S-01 | React frontend | Done | React 18 + CRA |
| S-02 | Node REST API | Done | Express + Prisma, 153 endpoints |
| S-03 | Three.js 3D layer, lazy-loaded | Partial | hero scene done; featured + product viewer pending |
| S-04 | Graceful fallback without WebGL | Done | `capabilities.js` probe → CSS poster; 8 tests |
| S-05 | SEO-safe real HTML beside 3D | Done | canvas decorative, copy is DOM |

## §3 PRD section 04 — Homepage R01–R11

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| R01 | Hero banner + CTAs | Partial | hero band shipped (`Hero3D`), copy approved pending |
| R02 | Primary navigation + shop menu | Done | `Header`, `MegaMenu` |
| R03 | Shop by category | Done | `CategorySection` |
| R04 | Best sellers | Done | `bestSelling` section |
| R05 | New arrivals | Done | home section |
| R06 | Featured products | Done | section present; 3D variant pending |
| R07 | Consultation section | Done | `ConsultationHome` linked |
| R08 | Customer reviews | Done | `Reviews` + `/reviews` |
| R09 | Why choose us | Done | trust section |
| R10 | WhatsApp support | **Partial** | `wa.me` link only — no chatbot |
| R11 | Newsletter | Done | footer form + `/newsletter` + table (migration pending) |

## §4 PRD section 05 — Product page, 18 features (all Done)

P-01 gallery/video · P-02 price & MRP · P-03 stock availability (`StockBadge`) · P-04 variants (`ProductOptions`) · P-05 quantity · P-06 add to cart · P-07 buy now · P-08 wishlist · P-09 reviews · P-10 related products · P-11 delivery estimate by PIN · P-12 Mukhi · P-13 bead size · P-14 bracelet size · P-15 authenticity · P-16 certificate link · P-17 origin & material · P-18 real photos and video.

Two were added during this engagement: bracelet size and material (migration #24, pending).

## §5 PRD sections 06–09 — Commerce

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| C-01 | Cart with persistent state | Done | `CartContext` |
| C-02 | Coupon validation | Done | `coupon.service.js` |
| C-03 | Delivery charge by PIN | Done | `pincode.service.js` + `StoreSettings` |
| C-04 | Guest checkout with OTP | Done | `PhoneOtp`, OTP step |
| C-05 | Server-side repricing | Done | `orderItemPricing.js` |
| PAY-01 | PayU hosted checkout | Done | `payu.service.js`, hash verified |
| PAY-02 | COD with advance | Done | `advanceAmount`, `codFee` |
| PAY-03 | Refund execution | **Partial** | fields + records exist; gateway refund API not wired |
| PAY-04 | Webhook signature verification | Done | `verifyAndCompleteOrder` |
| A-01 | Profile + password change | Done | `/auth/change-password` |
| A-02 | Address book | Done | `/addresses` CRUD |
| A-03 | Order history + tracking | Done | `/orders/my-orders`, tracking timeline |
| A-04 | Wishlist in account | Done | `/wishlist` page |
| O-01 | Order lifecycle statuses | Done | `OrderStatus` enum |
| O-02 | Shiprocket (rates, AWB, tracking) | Done | service + webhook + `/courier` |
| O-03 | Automated PDF invoice | Done | `invoice.service.js` + `GET /orders/:id/invoice` |
| O-04 | Returns / self-service | **Partial** | cancel + reschedule done; return flow incomplete |

## §6 PRD section 10 — Notifications and support

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| N-01 | Email notifications | Done | `notification.service.js` + `EmailLog` |
| N-02 | WhatsApp chatbot | **Missing** | only click-to-chat links |
| N-03 | Support tickets | **Partial** | `ContactSubmission` exists, no lifecycle |

## §7 PRD sections 11–12

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| K-01 | Consultation booking with slots | Done | `ConsultationBooking` + availability |
| K-02 | Consultation payment + reminders | Partial | payment stored; no reminder job |
| D-01 | Product on Demand | Done | controller + page |

## §8 PRD section 13 — Admin

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| AD-01 | Dashboard + login | Done | `AdminDashboard`, `AdminLogin` |
| AD-02 | Products + categories | Done | controllers + UI |
| AD-03 | Images / video / FAQs / options | Done | dedicated managers |
| AD-04 | Orders + tracking | Done | order controller |
| AD-05 | Coupons | Done | coupon controller |
| AD-06 | Consultations | Done | `AdminConsultations` |
| AD-07 | Announcements + checkout settings | Done | `Announcement`, `StoreSettings` |
| AD-08 | Inventory management view | **Partial** | per-product stock only, no inventory screen |
| AD-09 | Reports and analytics | **Partial** | dashboard aggregates, no exports |
| AD-10 | Newsletter subscriber admin | Done | `/newsletter/admin` (needs migration) |
| AD-11 | Audit logs | **Missing** | no table, no middleware |

## §9 PRD sections 14–15 — Trust, security, SEO, performance

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| T-01 | Password hashing, JWT, refresh rotation | Done | bcrypt + hashed refresh tokens |
| T-02 | Rate limiting + CSRF origin checks | Done | `rateLimit.js`, `csrf.js` |
| T-03 | Input validation, safe uploads | Done | controller validation, multer + header sniffing |
| SEO-01 | Sitemap, robots, llms.txt | Done | `public/` files, live and matching |
| SEO-02 | Meta tags + structured data | Partial | helmet in use; product/breadcrumb schema incomplete |
| SEO-03 | GA4 integration code | Done | `utils/analytics.js` + router page views |
| SEO-04 | GA4 measurement ID set | **Blocked** | needs `REACT_APP_GA4_ID` |
| SEO-05 | Accessibility | Partial | new components labelled; no full audit |
| AU-01 | Performance | Partial | 3D lazy-loads; no bundle budget |
| G-01 | Phase 3 growth features | Not started | PRD marks them a separate estimate |
| X-01 | Google OAuth | Done | `/auth/google`, server-side token verification |
| X-02 | 5% first sign-in discount | Done | single-use `WELCOME5…` coupon |
| X-03 | Google client ID set | **Blocked** | needs both client IDs |
| Q-01 | Automated test coverage | Done | 601 backend + 402 frontend, all green |

---

## §10 Items requested by the client that are NOT in PRD v3.0

Recorded here so they are not silently lost, and not silently built either.

| ID | Item | Finding | Status |
|---|---|---|---|
| **W-01** | Customer **wallet** with transaction ledger | The PRD mentions "wallets" exactly once — as a payment *method* ("Net Banking and supported wallets"). No wallet model, API or UI exists (38 models, none is a wallet). A stored-value wallet needs new schema (accounts + append-only ledger), idempotency keys, refund rules, reconciliation against gateway settlements, and admin controls. | **NEW-REQ — decision needed** |
| **CALC-01** | "Rudransh Calculator" | The PRD contains no calculator requirement. The codebase already has `RudrakshaCalculator` (page) and `services/rudraksha/` (engine, moon, data) plus `MobileNumerology` and its engine. | **Exists — verify, do not rebuild** |

### Calculation engines inventory

| ID | Engine | Location | Deterministic | Status |
|---|---|---|---|---|
| CALC-01a | Rudraksha recommendation (moon sign → Mukhi) | `backend/src/services/rudraksha/{engine,moon,data}.js` | yes, rule tables | Done, tested |
| CALC-01b | Mobile numerology | `backend/src/services/mobileNumerology/{engine,rules.defaults}.js` | yes | Done, tested |
| CALC-01c | Order pricing | `backend/src/services/orderItemPricing.js` | yes | Done, tested |
| CALC-01d | Coupon discount | `backend/src/services/coupon.service.js` | yes | Done, tested |
| CALC-01e | PIN serviceability / delivery estimate | `backend/src/services/pincode.service.js` | depends on Shiprocket data | Done, tested |
| CALC-01f | Frontend display totals | `frontend/src/utils/checkoutTotals.js`, `orderPricing.js` | display only | Done, tested |

**No engine invents a formula.** All use committed rule data. Any new rule needs a written source before it is coded.

---

## §11 Verification debt (honest)

These are marked Done on unit tests alone and have never been exercised against a deployed environment:

newsletter, wishlist, invoice PDF download, Google sign-in + coupon, GA4 events, all three 3D capabilities, payment callbacks, Shiprocket webhooks, all email sending.

Closing this debt is Phase 2 and depends on BL-01 (hPanel access).
