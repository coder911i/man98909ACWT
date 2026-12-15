# TASK BACKLOG — AstroLogical Solutions

**Code state:** `ecc0be4` · **Baseline:** 601 backend tests, 402 frontend tests, all green
**Hosting:** Hostinger (frontend static + Node/PM2 backend + MySQL). Deployment deferred.
**Rule:** one task at a time; a task is DONE only with evidence.

Every task below carries: priority, dependencies, existing implementation, required change, scope (FE/BE/DB), acceptance criteria, test cases and deployment dependency.

---

## Sprint 0 — Deployment path (owner-gated, no code)

| ID | Task | Pri | Depends | Existing | Change | Scope | Acceptance | Tests | Deploy dep |
|---|---|---|---|---|---|---|---|---|---|
| **DEP-01** | Record hPanel facts: Git deploy available? SSH? document root? app dir + Node version? | P0 | owner access | unknown | none (read-only) | none | six answers written down | n/a | unblocks everything |
| **DEP-02** | Prove backup + rollback on a non-production copy | P0 | DEP-01 | none | none | none | dump + folder copy restored successfully once | restore a table, read it back | required before any deploy |
| **DEP-03** | Document the frontend deploy step including `.htaccess` | P0 | DEP-01 | `.htaccess` sits outside `public/`, not in `build/` | add a deploy checklist | none | a deep route (`/product/x`) returns 200 after deploy | manual | every frontend deploy |

**Why DEP-03 matters:** `npm run build` copies only `public/`. `.htaccess` lives at `frontend/.htaccess`, so a naive `build/` upload loses SPA routing and the HTTPS redirect.

---

## Sprint 1 — Prove what is already built

All of these are written and unit-tested; none has run against a real deployment.

| ID | Task | Pri | Depends | Existing | Required change | Scope | Acceptance | Test cases | Deploy dep |
|---|---|---|---|---|---|---|---|---|---|
| **T-101** | Newsletter end-to-end | P1 | DEP-02 + migration #23 | controller, routes, tests | none — verify only | FE/BE/DB | subscribe 201, duplicate 200, unsubscribe 200, row visible | 4 HTTP cases + DB read | backend deploy |
| **T-102** | Wishlist end-to-end | P1 | T-101 | API + PDP heart + `/wishlist` page | none — verify | FE/BE/DB | add, list, remove, guest→login | 5 UI cases | backend + frontend deploy |
| **T-103** | PDF invoice | P1 | DEP-02 | `invoice.service.js`, download button | none — verify | FE/BE | PDF opens, totals equal the order | totals diff, 403 for stranger | backend deploy |
| **T-104** | Apply migrations #23 #24 to staging | P1 | DEP-02 | 2 pending migrations | run `prisma migrate deploy` | DB | `migrate status` clean on staging | rollback both | staging DB only |
| **T-105** | GA4 live | P1 | `REACT_APP_GA4_ID` | `utils/analytics.js` | set env at build time | FE | page_view + add_to_cart in GA4 realtime | 2 events | frontend build |
| **T-106** | Google sign-in live | P1 | client IDs | `/auth/google` + coupon service | set env both sides | FE/BE | session created; coupon once | first vs second login | backend + frontend |

---

## Sprint 2 — PRD gaps, customer facing

| ID | Task | Pri | Depends | Existing | Required change | Scope | Acceptance | Test cases | Deploy dep |
|---|---|---|---|---|---|---|---|---|---|
| **T-201** | Returns / exchange flow | P1 | T-104 | cancel + reschedule only; refund fields exist | new statuses + admin approve + stock restore | FE/BE/DB | requested→approved→returned; stock restored exactly once | happy path, double approve, cancel after ship | migration |
| **T-202** | GST / business details page | P2 | none | 4 legal pages | new page + footer link + real business data | FE | renders real data, no placeholders | content review | frontend |
| **T-203** | Structured data (product, breadcrumb) | P2 | none | helmet partial | JSON-LD on PDP + category | FE | Rich Results test passes | 2 pages | frontend |
| **T-204** | WhatsApp chatbot | P1 | WhatsApp Business API | `wa.me` link only | webhook + intent routing + handoff | FE/BE | inbound message gets a routed reply | 3 intents + fallback | new credentials |
| **T-205** | Support ticket lifecycle | P2 | T-204 | `ContactSubmission` | status model + admin reply | FE/BE/DB | open→replied→closed with trail | 3 transitions | migration |
| **T-206** | Refund execution via PayU | P1 | PAY-03 partial | refund fields only | call gateway refund API, record result | BE | refund id stored, order marked refunded | success, failure, retry | credentials |

---

## Sprint 3 — Admin and operations

| ID | Task | Pri | Depends | Existing | Required change | Scope | Acceptance | Test cases | Deploy dep |
|---|---|---|---|---|---|---|---|---|---|
| **T-301** | Inventory screen | P2 | none | per-product stock field | list + low-stock filter + bulk adjust | FE/BE | change reflected in storefront | 3 stock transitions | migration (none) |
| **T-302** | Sales report export (CSV) | P2 | none | dashboard aggregate | date-range query + CSV | FE/BE | totals reconcile with dashboard | 2 date ranges | none |
| **T-303** | Audit log | P1 | none | none | table + middleware on admin writes | BE/DB | every admin write produces one row | 4 actions | migration |
| **T-304** | Newsletter admin screen | P2 | T-101 | API only | list + unsubscribe UI | FE | unsubscribed address stops mailing | 2 cases | frontend |
| **T-305** | Support staff role | P2 | T-303 | USER/ADMIN/ASTROLOGER | new role + scoped permissions | BE/DB | staff cannot reach settings/backups | 5 permission checks | migration |

---

## Sprint 4 — Experience and 3D

| ID | Task | Pri | Depends | Existing | Required change | Scope | Acceptance | Test cases | Deploy dep |
|---|---|---|---|---|---|---|---|---|---|
| **T-401** | Featured products 3D | P2 | S-03 partial | hero scene + capabilities | new lazy scene | FE | lazy, pauses off-screen, poster fallback | 3 capability paths | frontend |
| **T-402** | Product gallery 3D viewer | P2 | T-401 | image gallery | orbit viewer + mobile fallback | FE | interaction on desktop, static on mobile | 2 device paths | frontend |
| **T-403** | Premium UI pass | P2 | none | current CSS tokens | consistent tokens across shop/PDP/checkout/account | FE | no break at 360/768/1440 | 3 widths per page | frontend |
| **T-404** | Accessibility pass | P2 | T-403 | labels on new components only | focus, contrast, alt, keyboard journey | FE | keyboard-only cart→checkout completes | 6 checks | frontend |
| **T-405** | Homepage copy correction | P1 | owner approval | hero says "Authentic & Certified" | conditional or softer claim | FE | claim matches product data | content review | frontend |

**T-405 note:** `isCertified` defaults to `false` and no seed sets it, so a site-wide "Certified" claim is not supported by data today.

---

## Sprint 5 — Hardening

| ID | Task | Pri | Depends | Existing | Required change | Scope | Acceptance | Test cases | Deploy dep |
|---|---|---|---|---|---|---|---|---|---|
| **T-501** | Dependency remediation plan | P2 | none | FE 68 advisories (1 critical), BE 2 | staged upgrade plan, no `--force` | both | plan with risk per package | build + suite after each step | none |
| **T-502** | Untrack `frontend/.env` after rotation | P1 | key rotation | file tracked | `git rm --cached`, rotate | FE | file untracked, app runs | boot check | env update |
| **T-503** | Performance budget | P3 | none | none | size + LCP budget in CI | FE | build fails on regression | 1 budget check | none |
| **T-504** | Integration tests for 3 journeys | P2 | T-104 | unit tests only | browse→cart→checkout, login→orders, admin→create product | both | suites run against staging | 3 journeys | staging |

---

## Deferred pending a product decision

| ID | Item | Why deferred |
|---|---|---|
| **W-01** | Customer wallet + ledger | Not in PRD v3.0. Needs schema (accounts + append-only ledger), idempotency, refund rules, reconciliation, admin controls, and a compliance review. |
| **G-01** | Phase 3 growth (loyalty, referrals, automation, Meta Pixel) | PRD marks these a separate estimate. |

---

## Backlog rules

1. No task starts before its dependency is DONE.
2. Evidence is mandatory: test output, HTTP response, or a recorded run.
3. Anything that cannot be verified is marked BLOCKED, never DONE.
4. Production changes require written approval, per task.
5. Existing working functionality is never removed to make a task easier.
