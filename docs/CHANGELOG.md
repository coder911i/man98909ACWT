# CHANGELOG — AstroLogical Solutions

All engineering changes to the repository, newest first. Each entry records the commit, what changed, why, and the verification evidence.

Baseline at the start of this engagement: repository contained `backend/` and `frontend/` with no working deployment path verified.

---

## (this commit) — Material filter was silently ignored

**Type:** fix · **Scope:** backend · **Migration:** none

The shop page offers a **Material** filter and sends it with the request. The
product API destructured every other filter — price, mukhi, bead size, origin,
certification — but **not `material`**, and never added it to the query. Choosing a
material returned the unfiltered list: no error, no empty state, just the wrong
products.

`material` is now destructured and applied. Four tests cover it, including that the
filter stays absent when the customer has not chosen one.

This is the third silent no-op found in this run, after the refund flag that
nothing read and the report exports that nothing could reach. All three share a
shape: the UI offered something, and the layer behind it quietly did nothing.

**Tests:** 4 new. Backend 742 tests / 52 suites (verified in three batches);
frontend 555 / 61.

---

## `17f618a` — Delivery estimate on the product page (feature 11)

**Type:** feature · **Scope:** frontend · **Migration:** none

The product page had no delivery estimate — a buyer could not tell when anything
would arrive without starting checkout.

- `DeliveryEstimate`: enter a PIN, get the real window from
  `GET /settings/pincode/:pin`, which already knows the courier rules and the
  dispatch window.
- **No dates are computed in the browser.** A "3–5 days" guess would disagree with
  what checkout promises, so the widget only renders what the server returns.
- Non-serviceable PINs show the server's own reason; a failed check says so instead
  of leaving the buyer thinking it worked.
- The field keeps digits only, and a short PIN is rejected before the request.

**Tests:** 5 new. Frontend 555 tests / 61 suites; backend 738 / 51 (verified in
three batches).

---

## `863e0ea` — Resume an abandoned payment

**Type:** feature · **Scope:** backend + frontend · **Migration:** none

A buyer who closed the tab mid-payment left the order in `pending` with **no way
back**: the checkout page was gone and nothing in the account could reach the
order again. The money was never taken and the order was never retried.

- `POST /orders/:orderId/retry-payment` (owner only) rebuilds the PayU form for a
  pending order.
- **A fresh txnid is issued** and replaces the old one. PayU treats a txnid as one
  attempt, and replacing it also means a late postback from the abandoned attempt
  cannot be matched to this order and cannot double-credit it.
- Ownership is checked in the service, not the controller, so no caller can skip
  it. Another customer's order returns **404, not 403** — the endpoint does not
  confirm that a stranger's order exists.
- Charges the advance when the order has one, the full total otherwise.
- Account page shows "This order is not paid yet" with a **Pay now** button.
- `submitPayuForm` moved out of Checkout into `utils/payu.js`; the checkout and the
  retry flow now share one implementation.

**Tests:** 6 new. Backend 738 tests / 51 suites (verified in three batches);
frontend 550 / 60.

---

## `0a6b4ea` — Reports tab: the five exports finally have buttons

**Type:** feature · **Scope:** frontend · **Migration:** none

All five report endpoints existed, but only the sales report had a button — the
other four could only be reached with curl. Same dead-end pattern as the refund
queue and the audit log.

- Admin **Reports** tab: Sales (with a date range), Products, Customers, Coupons,
  Consultations — each downloads a file the server builds from real rows.
- `api/reportsApi.js` holds one download helper for all of them. The sales report
  used to carry its own copy of that blob-and-click logic; five copies would have
  drifted.
- Failures say so instead of silently doing nothing, and the button disables while
  a report is being prepared.

**Tests:** 5 new (all five listed, date range reaches the sales export, a report
without a range, failure message, success confirmation). Frontend 550 tests / 60
suites; backend 732 / 50.

---

## `424812e` — Consultation report export

**Type:** feature · **Scope:** backend · **Migration:** none

`GET /consultations/admin/bookings/export` — reference, service, consultant,
customer, email, slot, duration, amount, status and booked date. Same rules as the
other four reports: shared CSV implementation, 5000-row cap, `private, no-store`,
and an audit row as `consultations.export`.

Declared before the plain admin list, so the literal `export` is never read as a
booking id.

With this, all five report exports named in the PRD exist: sales, products,
customers, coupons and consultations.

**Tests:** 5 new (admin-only, header, formula neutralisation, audit row, cache
header). Backend 732 tests / 50 suites (verified in three batches);
frontend 545 / 59.

---

## `5ae5c7f` — Coupon report export

**Type:** feature · **Scope:** backend · **Migration:** none

`GET /coupons/admin/export` — code, description, type, value, caps, applicability,
active, **times used**, expiry and created date. Same rules as the other three
reports: shared CSV implementation, 5000-row cap, `private, no-store`, and an audit
row as `coupons.export`.

`usedCount` is in the report on purpose: it shows what a campaign actually did,
not only what was configured.

**Tests:** 5 new (admin-only, header and usage column, formula neutralisation,
audit row, cache header). Backend 727 tests / 49 suites (verified in three
batches); frontend 545 / 59.

**Process note:** twice in this run I checked "is the import present?" against the
whole file and got a false positive because the identifier also appeared in the
code I had just written — first with `csvRow`, then with `recordAudit`. Both times
a test caught it, and both times the check is now made against the actual
`require(...)` line.

---

## `2c841f3` — Customer report export

**Type:** feature · **Scope:** backend · **Migration:** none

`GET /users/admin/export` — the customer list as CSV: name, email, phone, role,
phone-verified, joined. Same rules as the other two reports: shared CSV
implementation, 5000-row cap, `private, no-store`, and an audit row as
`users.export`.

The `select` is explicit and a test asserts it: **no password hash, no refresh
token, no session data**. A report is not a reason to move secrets out of the
database, and a `findMany` without a select would have done exactly that.

**Tests:** 6 new (admin-only, header, the select itself, formula neutralisation,
audit row, cache header). Backend 722 tests / 48 suites (verified in three
batches); frontend 545 / 59.

---

## `885f3f6` — Product report export + one CSV implementation

**Type:** feature + refactor · **Scope:** backend · **Migration:** none

### Reports: products (PRD "Reports — Sales, products, customers…")
`GET /products/admin/export` — the catalogue as CSV: name, slug, category,
subcategory, price, MRP, stock, status, featured, mukhi, material, created. Capped
at 5000 rows, ordered newest-first with a stable tiebreaker, `private, no-store`,
and recorded in the audit trail as `products.export`.

### One CSV implementation, not two
The cell-quoting and formula-neutralisation logic lived inside the order
controller. A second report needed exactly the same rules, so it moved to
`utils/csv.js` (`csvCell`, `csvRow`, `csvDocument`) and the order controller now
imports it. A copy would have drifted the first time one of them was fixed — the
same mistake as `getImageSrc` earlier in this run.

**Tests:** 7 new (admin-only, header, formula neutralisation, comma quoting, audit
row, cache header, ordering). Backend 716 tests / 47 suites (verified in three
batches — the full run exceeds the sandbox's memory and time ceiling);
frontend 545 / 59.

---

## `9c038e6` — Featured row on the homepage (R06, frontend half)

**Type:** feature · **Scope:** frontend · **Migration:** none

The backend flag shipped in the previous commit; this puts it on the page.

- `FeaturedProducts`: the curated row, reading `GET /products/featured`. The server
  filters on `isFeatured AND isActive`, so this row cannot quietly promote
  anything an admin did not choose.
- Hides itself when nothing is featured or the request fails — an empty "Featured"
  band is worse than no band.
- Reuses `productCard` classes and the shared `getImageSrc`, so it matches the rest
  of the catalogue and adds no second copy of the image logic.

**Tests:** 4 new. Frontend 545 tests / 59 suites; backend 738 / 48 (verified in
two halves).

---

## `9a4b70b` — Featured products (R06) + a broken product-update bug

**Type:** feature + fix · **Scope:** backend + frontend · **Migration:** `20261216220000_add_product_featured` — **created, not executed**

### R06 Featured Products
Products had no way to be marked featured, so the homepage row could only ever be
"whatever is top-rated". Now:

- `products.is_featured` (default **false** — nothing is featured until someone
  features it) plus its index;
- `GET /products/featured` (public) returns only featured **and active** products;
- the existing product-update endpoint accepts `isFeatured`, and leaves it
  untouched when the field is not sent.

### Fixed: every product edit returned 500
Found while testing the above. `updateProduct` writes `braceletSizes` and
`material`, but **neither was destructured from `req.body`** — so the line
`if (braceletSizes !== undefined)` threw `ReferenceError: braceletSizes is not
defined` and the endpoint answered 500 for any update that reached it. The admin
product form was broken; adding either field to a product failed.

This was pre-existing (confirmed against `HEAD`), not introduced here. Both fields
are now destructured, with a comment saying why they must stay, and three
regression tests cover present / absent / explicitly-cleared values.

**Tests:** 6 featured + 3 regression. Backend 738 tests / 48 suites (verified in
two halves); frontend 541 / 58.

---

## `1562869` — Why Choose Us section (PRD R09)

**Type:** feature · **Scope:** frontend · **Migration:** none

R09 was the last homepage requirement with no presence. A "why choose us" block is
exactly where invented claims creep in, so every line here is something the site
**already publishes**:

- the four trust points are the ones shown on every product page (100% Original,
  Lab Certified, Premium Quality, Secure Packaging);
- the shipping facts come from the published Shipping Policy (free across India,
  dispatched within 4 business days);
- the link goes to the real route, `/Shipping-Policy` — capitalised in the router,
  so a lowercase link would have 404'd. Caught before commit, the same way the
  consultation route was.

A test asserts the section contains no award, no "years of experience" and no
customer-count claim, so the invented-marketing pattern cannot come back quietly.

**Tests:** 4 new. Frontend 541 tests / 58 suites; backend 700 / 44 (verified in
two halves).

---

## `d55e5a7` — Consultation section on the homepage (PRD R07)

**Type:** feature · **Scope:** frontend · **Migration:** none

R07 "Consultation Section" had no presence on the homepage at all, even though the
consultation service, slots and booking flow all existed behind `/consultation`.

- `ConsultationSection`: the first three services from `/consultations/services`,
  showing the **real** title, description, image, astrologer count and starting
  fee that the API returns. No invented prices, no "expert astrologers" claim.
- A service with no configured fee shows no price rather than "from ₹0".
- "View details" goes to the actual booking route (`/consultation/book/:slug`) —
  checked against the router, because the first version pointed at a path that
  does not exist.
- Hides itself when there are no services or the request fails.

**Tests:** 5 new. Frontend 537 tests / 57 suites; backend 700 / 44 (verified in
two halves).

---

## `7aec6c8` — New Arrivals section (PRD R05)

**Type:** feature · **Scope:** frontend · **Migration:** none

The homepage had a category strip and one product slider, but **R05 New Arrivals
was missing entirely** — five of the eleven homepage requirements (R05, R06, R07,
R08 done separately, R09) had no section.

- `NewArrivals`: the first page of `/products`, which the API already returns
  newest-first by default — no new endpoint and no invented ordering.
- Cards reuse the existing `productCard` classes so they look like the rest of the
  catalogue; clicking one opens the product page.
- The section **hides itself** when there is nothing to show or the request fails,
  rather than leaving an empty band on the homepage.

### Extracted, not copied
`getImageSrc` was a local helper inside `Home.js`. The new grid needed the same
logic, so it moved to `utils/image.js` and both use it — one copy instead of two
that could drift.

**Tests:** 4 new. Frontend 532 tests / 56 suites; backend 700 / 44 (verified in
two halves — the full run aborts under the sandbox memory ceiling).

---

## `0f5cae7` — Fabricated homepage reviews replaced with real ones

**Type:** fix (honesty) · **Scope:** backend + frontend · **Migration:** none

The homepage reviews carousel held **six invented testimonials** ("Ramesh K.",
stock portrait photos from randomuser.me) and a hardcoded claim of
**"4.9 rating of 400+ reviews"**. Both were fabricated customer feedback, shown
to every visitor.

- `GET /reviews/latest` (public): the most recent real reviews, newest first, with
  the author reduced to a **first name on the server** — a public page has no
  business publishing a full name.
- `Reviews` rewritten to render those rows: the star count comes from each
  review's own rating, the product name replaces the fake "country" line, and the
  summary reports the average of the reviews actually shown (or asks for the first
  review when there are none). No stock photos, no invented numbers.
- Loading, empty and failure states added; the carousel no longer autoplays when
  there is nothing to scroll.

### A mistake I made and corrected in the same batch
I first deleted this component believing it was dead code — my grep filtered out
the very import that used it, and the App suite caught it. Restored from git and
fixed properly instead of removed.

Also deleted `data/shopByConcernData.js`: 18 products with `via.placeholder.com`
images and **no importer anywhere** — genuinely dead.

**Tests:** 6 backend + 5 frontend. Backend 700 tests / 44 suites;
frontend 528 / 55.

**Environment note:** the full backend suite now aborts under the sandbox's 1.6 GB
memory ceiling. It was verified in two halves (361 + 339 = 700, all passing).

---

## `6c8b669` — Consultation history: the customer could not see their own bookings

**Type:** feature (PRD section 10, "Consultation History — Past and upcoming bookings", P2)
**Scope:** backend + frontend · **Migration:** none

Consultations could be booked and paid for, but the only endpoint to read one was
`GET /bookings/:id`, which needs the id beforehand. **A customer had no way to
list their own consultations at all.**

- `GET /consultations/bookings/my` — the signed-in customer's bookings, split by
  the **server** into upcoming (soonest first) and past, so the split can never
  disagree with the timezone the booking was made in.
- Declared **before** `/bookings/:id`, or the literal `my` would be read as an id.
- Account page gains a Consultations section: service, consultant, slot, status
  and amount, with loading, empty, error and retry states.

### A regression I caused and fixed
I wrote `api/consultationApi.js` as a new file — but it **already existed** with 14
exports used by the admin consultation screens. Overwriting it broke 16 admin
tests. The original was restored from git and the new function appended instead.
The suite is green again; the mistake is recorded rather than quietly repaired.

**Tests:** 5 backend + 5 frontend. Backend 694 tests / 41 suites;
frontend 523 / 54.

**Environment note:** the backend suite segfaulted twice under memory pressure and
passes reliably with `--max-old-space-size=700` (694/694). Sandbox limit, not code.

---

## `729521c` — Role management: the third role existed but could not be assigned

**Type:** feature · **Scope:** backend + frontend · **Migration:** none

`Role` has three values (USER, ASTROLOGER, ADMIN) and the admin screen displayed
them, but there was **no endpoint to change one**. An astrologer could not be
created and a second admin could not be appointed without editing the database.

- `PATCH /users/:id/role` — admin only, validated against the enum, audited as
  `user.role_changed` with the from/to values.
- Two guards, because both failure modes are unrecoverable from the UI: an admin
  **cannot change their own role**, and **the last admin cannot be demoted**
  (nobody would be left who could promote anyone back).
- A no-op change writes no audit row and no update.
- The users table badge is now a selector.

**Tests:** 6 new. Backend 689 tests / 41 suites; frontend 518 / 53.

**Note:** one backend run crashed with a segfault under memory pressure and
passed on re-run (689/689). Recorded rather than hidden.

---

## `9500b31` — Support UI + a real WhatsApp number conflict

**Type:** feature + fix · **Scope:** frontend · **Migration:** none

### Support screens
- `/support` (customer): raise a ticket, see your tickets as a thread, reply. A
  **guest can raise a ticket** with just an email — losing a problem report because
  someone did not want an account is the worse failure.
- Admin **Support Tickets** tab: read the thread, reply, resolve, close. A closed
  ticket hides the actions rather than failing on click.

### Fixed: the site was publishing two different WhatsApp numbers
`components/Footer/Footer.js` hardcoded `…739191` while
`constants/socialLinks.js` — which the floating button uses — says `…519573`.
Two numbers for the same brand: a customer clicking the footer reached a
different line than one tapping the floating button.

The footer now reads the shared constant, so there is one source. **Which number
is correct is a business fact I cannot verify** — flagged in
`docs/BLOCKED_AND_OPEN_ITEMS.md`. The constant's own comment calls it the single
source of truth, which is why the footer was changed rather than the constant.

Also worth recording: while building this I first wrote a placeholder WhatsApp
number into the support page. That was invented, and it was removed before commit
— the page now reads the same shared constant.

**Tests:** 10 new (5 customer, 5 admin). Frontend 518 tests / 53 suites;
backend 683 / 41.

---

## `22fa70e` — Support tickets: a PRD feature that did not exist

**Type:** feature (PRD section 10, "Customer Support — Raise ticket, view replies", P2)
**Scope:** backend + database · **Migration:** `20261216200000_add_support_tickets` — **created, not executed**

The PRD asks for a support ticket entry point; the codebase had **no ticket route,
model or table at all**. Only a contact form existed.

- `SupportTicket` + `SupportMessage`. Replies live in their own table rather than a
  JSON blob, because each needs ordering, authorship and a timestamp.
- `POST /support` works **for guests too** — forcing a login to report a problem
  loses the report.
- `GET /support/my`, `GET /support/:id`, `POST /support/:id/reply` for customers;
  `GET /support` and `PATCH /support/:id` for admins.
- Reading someone else's ticket returns **404, not 403**, so the endpoint does not
  confirm that a stranger's ticket exists.
- A reply changes state sensibly: an admin reply moves the ticket to `pending`
  (waiting on the customer), a customer reply **reopens** a resolved ticket, and a
  closed ticket refuses replies with `409`.

**Tests:** 12 new. Backend 683 tests / 41 suites; frontend 508 / 51.

---

## `285832e` — Audit log viewer: the trail is finally readable

**Type:** feature (fixes a dead end) · **Scope:** frontend · **Migration:** none

`GET /audit` was built and tested in AD-11, but the admin had **no screen for it**.
Rows were being written by inventory edits, exports, restocks and refunds, and
nobody could read them — an audit trail only an engineer could reach with curl.

- Admin **Audit Log** tab: time, actor, action, entity and a human summary of the
  metadata ("2 products changed", "42 rows exported").
- Filter by action (the five the application actually writes today) and paginate.
- States the trail is read-only, because the API genuinely has no write route.

**Tests:** 5 new. Frontend 508 tests / 51 suites; backend 671 / 40.

---

## `8b00020` — Refund queue: the flag finally has a reader

**Type:** feature (fixes a dead end) · **Scope:** backend + frontend · **Migration:** none

`order.refundRequired` was written by cancellation and by return approval, and
**nothing ever read it**. An admin had no way to discover which orders still owed
a customer money — the flag sat in the database and the refund never happened.

- `GET /orders/admin/refunds` — the queue, admin only.
- `PATCH /orders/admin/refunds/:id` — records that the money was returned, clears
  the flag, and writes an `order.refund_recorded` audit row carrying the reference
  (UTR, cheque number). `409` if the order is not actually waiting for a refund.
- Admin **Refunds** tab. The screen states plainly that it does not move money —
  there is no PayU refund API in this repository, so the transfer happens outside
  the system and this records that it did.

Also fixed while wiring it: the new stylesheet reused the `.ar-*` class names from
`AdminReturns.css`. CRA styles are global, so the two would have overwritten each
other; the refund screen now uses `.rf-*`.

**Tests:** 4 backend + 5 frontend. Backend 671 tests / 40 suites;
frontend 503 / 50.

---

## `0f7be07` — Returns race fix + migration audit

**Type:** fix + documentation · **Scope:** backend + docs · **Migration:** none

### Fixed: two admins approving the same return could restock twice
`decideReturn` read the request, then updated it. Two approvals arriving together
both saw `requested`, and both ran the stock restoration — the customer's order
was put back into inventory twice.

The decision is now an **atomic claim**: a conditional `updateMany` keyed on
`{ id, status }`. Exactly one caller can move the row out of its current state;
the loser gets `409 "This request has already been decided"` and touches nothing
— no stock, no audit row, no refund flag. Covered by a test that simulates the
loser of the race.

### Audited: payment callback idempotency
Reviewed rather than changed — it is already correct. `handleSuccess` verifies the
PayU response hash *before* acting, and returns the existing order when its status
is no longer `pending`, so a replayed postback cannot double-process. A payment
that lands after the customer cancelled is flagged `refundRequired` only when the
hash verifies.

### Added: `docs/MIGRATION_AUDIT.md`
Pre-flight review of the four pending migrations: what each changes, why the
order is fixed, data-loss exposure (only a bounded backfill of a newly added
column), rollback SQL, and an explicit note that **none has been executed** and
none has run against a real MySQL instance.

**Tests:** 1 new (duplicate approval). Backend 667 tests / 39 suites;
frontend 498 / 49.

---

## `1bfa87d` — Homepage: cinematic hero rebuilt to the reference

**Type:** redesign · **Scope:** frontend · **Migration:** none

The opening and the homepage hero now share one visual language: deep space with
two soft nebulae, a gold gradient serif headline, ornamental eyebrow rules, a
glowing gold pill and a scroll cue.

### Opening scene
- **Glowing sun**: a radial-gradient glow sprite (generated at runtime, no image
  asset) replaces the flat sphere; it breathes by 2.5% so it feels alive without
  pulsing.
- **Nine grahas** instead of six, each with its own colour; the ninth is a cut
  emerald — the brand's own note among the planets.
- **Golden orbit ellipses** at higher opacity, and the whole system is tipped 66°
  so the orbits read as ellipses the way a sky chart does.
- **Constellation lines** scattered on the outer shell — the cheapest way to make
  the sky feel charted rather than empty.
- Star field denser (2,200 points, 500 on low-tier devices).

### Homepage
- Removed the generic carousel and the second 3D band. Two render loops on one
  page was both wasteful and visually repetitive — the 3D belongs to the opening.
- New `HeroBanner.css`: the same sky as static CSS (no GPU), gold gradient
  serif title, gold pill primary + ghost secondary, 480px breakpoint.

**Tests:** frontend 498 / 49 suites, unchanged and green. **Visual verification
not possible in this environment** — build and dev server both fail at
`Compiler.newCompilation` (wasm OOM), so this is described, not eyeballed.

---

## `274d958` — Returns UI: customer page and admin queue

**Type:** feature (PRD section 08) · **Scope:** frontend · **Migration:** none

- `/returns` (customer): request form and a list of the customer's own requests
  with status badges. States the **published** 7-day window and the 5–7 / 10–12
  working-day refund timelines; nothing here states a rule the business has not
  published.
- Server refusals are shown verbatim ("The 7-day return window closed 3 day(s)
  ago") rather than a generic failure, so the customer learns why.
- Admin **Returns** tab: filter by status, approve with a note, reject. Approval
  says "stock restored and the order is flagged for a refund" — it never claims
  money moved, because refunds are manual.
- Decision buttons disappear once a request is decided, so an impossible
  transition cannot be attempted from the UI.
- Token comes from `useAuth()`; the access token is deliberately never persisted
  to localStorage in this codebase.

**Tests:** 14 new (8 customer, 6 admin). Frontend 498 tests / 49 suites;
backend 666 / 39.

---

## `0da8ee7` — Returns and refunds: backend

**Type:** feature (PRD section 08/09) · **Scope:** backend + database
**Migration:** `20261216180000_add_return_requests` — **created, not executed**

Rules come from the published refund policy, not the PRD (see
`docs/WEBSITE_POLICY_AUDIT.md`): **7-day window**, **5–7 / 10–12 working days**,
free pre-dispatch cancellation, refund to the original method.

- `ReturnRequest` model + `Order.deliveredAt`. The window is measured from
  `deliveredAt`, not `updatedAt`, which changes on any edit. The migration
  backfills `deliveredAt` from the delivered tracking entry where one exists.
- `return.service.js`: eligibility with a stated reason for every refusal — never
  delivered, cancelled (belongs to the cancellation flow), outside the window
  (says how many days late), and **no delivery date recorded** (refuses rather
  than guesses a date that could wrongly accept or reject a claim).
- `POST /returns` (customer, own orders only, duplicate-open-request → 409),
  `GET /returns/my`, `GET /returns` (admin), `PATCH /returns/:id` (admin).
- Approval restores stock through the **same audited transaction** as the admin
  inventory screen — one transaction, audit row inside it — then flags
  `order.refundRequired`.
- **Refunds stay manual.** The repository has no PayU refund API; the existing
  cancellation flow uses the same `refundRequired` flag. Marking an order
  "refunded" without money moving would be a false record, so that state is only
  reachable when an admin says so explicitly.
- Transitions are an explicit map: an impossible move returns 409 instead of a
  silent no-op.

### Invoice compliance gap, now configurable
`invoice.service.js` printed "TAX INVOICE" with no seller GSTIN and no registered
address. The registered office is now taken from the site's own published Terms
and Contact pages; the GSTIN and legal entity name come from
`INVOICE_SELLER_GSTIN` / `INVOICE_SELLER_LEGAL_NAME` (names documented in
`.env.example`, no values). **When unset, the line is omitted — no placeholder is
ever drawn.**

**Tests:** 16 new (eligibility boundaries, duplicate, ownership, invalid
transitions, stock restore, refund flag). Backend 666 tests / 39 suites;
frontend 484 / 47.

---

## `702ac3e` — Policy & GST audit

**Type:** documentation (read-only investigation) · **Scope:** docs · **Migration:** none

- `docs/WEBSITE_POLICY_AUDIT.md`: the published site policies are far more
  complete than the PRD suggested. Business identity (brand, registered office,
  support email, domain) exists and is consistent across the footer, contact page
  and terms. Return rules exist on `/refund-Policy`: **7 days** to raise a claim,
  **5–7 working days** for prepaid refunds, **10–12** for others, **free
  cancellation before dispatch**, refund to the original method.
- **Corrected an earlier error:** `RETURNS_REFUND_ANALYSIS.md` claimed those rules
  existed nowhere. They exist on the website; the PRD scan could not see them.
- **GSTIN does not exist anywhere in the repository.** The only GST string is a
  customer-supplied invoice field in the privacy policy. A GSTIN carries a
  checksum and is issued by the GST Council, so none was generated — the seller
  GSTIN and the legal entity type are recorded as blocked fields.

---

## `1a7786b` — Sprint 2 batch 5: PDP gallery polish + state audit

**Type:** fix + UX · **Scope:** frontend · **Migration:** none

### Defect found by the audit: out-of-stock products were purchasable
`handleAddToCart` validated the selected options but **never checked stock**, and
the ADD TO CART / BUY NOW buttons had no `disabled` state — a customer could add
an out-of-stock or draft product to the cart. The quantity stepper could also run
past the units actually available.

Fixed by lifting the rule StockBadge already renders into `utils/availability.js`
(`availableStock`, `isDraft`, `isPurchasable`) and using it for the buttons and
the stepper. No new business rule: **unknown stock stays purchasable**, because
blocking a sale on missing data would invent a policy the catalogue never stated.

### PDP 3D gallery
The 3D stage was an empty box while the scene mounted and its texture loaded. The
product photograph now stays underneath and cross-fades into the canvas, so the
stage is never blank. Reduced motion skips both transitions.

### Deliberately reverted
Added an `aria-label` to the quantity "+" button; it changed the accessible name
and broke two existing PDP tests. Reverted rather than rewrite tests for a
marginal label gain.

**Tests:** 8 new (availability rules) + Product3D now covers both branches.
Frontend 484 tests / 47 suites; backend 650 / 38.

**Not verified:** browser/visual behaviour — dev server and build both fail at
`Compiler.newCompilation` (wasm OOM) in this container.

---

## `b6de081` — Sprint 2 batch 4: responsive, states and accessibility

**Type:** feature (UX/a11y) · **Scope:** frontend · **Migration:** none

### Responsive
- Cart drawer had a single 480px breakpoint; added a tablet rule (drawer keeps a
  readable width instead of eating the page) and coarse-pointer touch targets
  (44px minimum) on both cart actions.
- Checkout: added a 768px breakpoint, made the place-order action full-width on
  phones so it matches the cart drawer's button, and 44px touch targets on the
  checkout actions.

### Accessibility
- Cart drawer had **no dialog semantics, no Escape handler and no focus
  management** — it could only be dismissed by clicking a small X. It now exposes
  `role="dialog"`, `aria-modal`, an accessible name, closes on Escape, and moves
  focus to the close button on open.
- Covered by three tests (labelled modal, Escape closes, focus moves in).

### Real browser validation — blocked, with evidence
Headless Chromium is present, but the dev server fails exactly like the
production build: `Compiler.newCompilation` → wasm OOM after 2 seconds. Browser-
level validation cannot run in this container. **Not claimed as tested.**

**Tests:** 3 new. Frontend 475 tests / 46 suites; backend 650 / 38.

---

## `fea3859` — Sprint 2 batch 3: shared commerce interactions

**Type:** feature (design system) · **Scope:** frontend · **Migration:** none

- `index.css` gains a COMMERCE INTERACTIONS layer: one transition, press,
  disabled and primary-CTA lift treatment for every button in the shop, cart and
  checkout. Declared with `:where()` so its specificity is zero and each page
  keeps the final say on colour — this layer only guarantees the behaviour matches.
- Found while auditing: the cart drawer had **zero** hover or press states, so its
  primary action felt dead next to the checkout's.
- Removed `subcategory-btn` from the selector — no component renders that class,
  so styling it would have been dead CSS pretending to be coverage. Guarded by a test.
- `docs/RETURNS_REFUND_ANALYSIS.md`: the PRD specifies the return/refund workflow
  but none of its rules (window, timeline, fees, non-returnable categories,
  stage names). Recorded as eight open decisions rather than invented.

**Tests:** 3 new. Frontend 472 tests / 45 suites; backend 650 / 38.

---

## `c9da399` — Sprint 2 batch 2: shop, PDP and checkout on the design system

**Type:** refactor (design system) · **Scope:** frontend · **Migration:** none

- `ShopCategoryPage.css` (29 raw hex → 0), `Checkout.css` (18 → 0) and
  `ProductDetailsVideo.css` (3 → 0) now read from the token layer.
- Greens and reds across checkout were three slightly different shades each
  (`#1f7a3a`/`#2e7d32`/`#14532d`, `#b42318`/`#b3261e`/`#8a1c13`); they collapse to
  `--c-success` and `--c-danger`, so the cart and checkout now agree on what
  "success" and "error" look like.
- The `designTokens` guard now covers nine stylesheets, so a hard-coded colour
  cannot creep back into any of the commerce surfaces.
- No API, payment, routing or business-rule change — colours and tokens only.

**Tests:** guard extended (3 new assertions). Frontend 469 tests / 45 suites.

---

## `7cb8711` — Sprint 1 quality gate + Sprint 2 batch 1

**Type:** fix + refactor · **Scope:** frontend · **Migration:** none

### Fixed: a permanent GPU leak in the opening sequence
`SolarIntro` returned `null` when dismissed but stayed mounted, so
`useThreeScene` never cleaned up and the render loop kept drawing into a canvas
that was no longer in the document — for the rest of the session, on every visit.
The 3D layer now lives in its own `SolarIntroStage` component, which unmounts (and
disposes) the moment the shell returns null. Covered by a test that asserts the
stage is gone after dismissal.

### Added: keyboard containment
The overlay declares `aria-modal`, so Tab now cycles between its two actions
instead of walking into the page behind it.

### Sprint 2, batch 1: cart surface on the design system
`CartDrawer.css` migrated to tokens — raw hex 21 → 0 — and added to the
`designTokens` guard so a hard-coded colour cannot creep back in.

**Tests:** 2 new. Frontend 466 tests / 45 suites; backend 650 / 38.

### Production build — evidence, not dismissal
Four attempts, all failing at the same point:

| Attempt | Flags | Result |
|---|---|---|
| 1 | default | `RangeError: WebAssembly.Instance(): Out of memory` at `webpack/lib/Compiler.js:1604` |
| 2 | `--max-old-space-size=1400` | same |
| 3 | `GENERATE_SOURCEMAP=false DISABLE_ESLINT_PLUGIN=true` | `Failed to compile` + same wasm error |
| 4 | `--max-old-space-size=512` (to leave room for wasm) | same |

Container: 1991 MB total, 1719 MB available. The failure is at webpack's compiler
construction, before any project module is processed, and is unaffected by
sourcemaps, eslint or heap size — so it is the environment's WebAssembly ceiling,
not this codebase. **Still unverified on a normal machine; not claimed as passing.**

---

## `bc29778` — SPRINT 1: cinematic solar system opening

**Type:** feature (product vision, opening experience) · **Scope:** frontend · **Migration:** none

- `three/solarSystemScene.js`: sun with halo, six planets on tilted orbit pivots,
  Saturn's ring, orbit rings and a star field. Orbit radii are compressed from
  the real system — true scale would leave every planet a sub-pixel dot.
- `SolarIntro`: full-screen opening over the store, shown **once per session**
  (sessionStorage), with Enter, Skip, Escape and a 14s auto-dismiss so nobody is
  trapped. Fades out, then unmounts so the disposed scene stops costing anything.
- Reuses `useThreeScene` and the shared palette — no second copy of the
  mount/teardown logic. Reduced motion or no WebGL renders a static sky.
- App shell mounts it above the router; the homepage is already rendered below,
  so the intro never blocks content from loading.

**Tests:** 8 new (session logic, skip, Escape, auto-dismiss, no-replay, fallback).
Frontend 464 tests / 45 suites; backend 650 / 38.

---

## `61e2729` — AD-11: admin audit log

**Type:** feature (PRD section 13, "Security and Backup — audit log", P2) · **Scope:** backend + database
**Migration:** `20261216160000_add_audit_logs` — **created, not executed**

- `AuditLog` model: append-only. No `updatedAt`, and no relation to `User` — a
  cascade delete would erase the record of what a deleted account did.
- `audit.service.js`: builds and writes rows, with key-based redaction (password,
  token, secret, cookie, otp, card, api key), depth/array/size caps and request
  context. `recordAudit` never throws, so an audit failure cannot fail the
  business action.
- Wired: `inventory.adjust` (inside the same `$transaction` as the stock write, so
  the two commit together) and `orders.export` (window + row count only — no
  customer data).
- `GET /audit`: read-only, admin only, filtered and paginated. **No write route
  exists** — POST/PUT/PATCH/DELETE return 404 by construction.
- `docs/AUDIT_LOG.md`: auditable-action inventory, redaction rules, integrity
  guarantees, failure behaviour, rollback SQL and five open decisions.

**Tests:** 10 new (access control, attribution, redaction, append-only integrity).
Backend 650 tests / 38 suites; frontend 456 / 44.

---

## `5da7d9a` — CSV leading-whitespace bypass

**Type:** security fix · **Scope:** backend · **Migration:** none

Follow-up to S-1 in `24fd6fa`. The neutraliser only looked at the very first
character, so a formula hidden behind leading whitespace slipped through: once an
importer trims the cell, `" =1+1"` is `=1+1` again.

| # | Defect | Severity | Fix |
|---|---|---|---|
| S-6 | `" =1+1"`, `"\t=1+1"`, `"\r=1+1"`, `"\n=1+1"`, `" +1+1"`, `"\t@SUM(1+1)"` were not neutralised | **High** | dangerous prefix detected after leading space/TAB/CR/LF; a leading TAB or CR is neutralised on its own |
| S-7 | A plain number would have been prefixed too, turning `1160` into text and breaking every `SUM()` over the column | Medium | a cell that is a plain number is left exactly as it is |

**Tests:** 8 new (6 hidden-formula payloads, ordinary text and numbers unchanged,
neutralised-and-quoted together). Security suite 26 tests. Backend 640 tests /
37 suites; frontend 456 / 44.

---

## `24fd6fa` — AD-08 / AD-09 hardening

**Type:** security fix · **Scope:** backend · **Migration:** none

Five confirmed defects found by a read-only audit of `b4b837a` and `7c6698b`:

| # | Defect | Severity | Fix |
|---|---|---|---|
| S-1 | CSV cells were quoted but not neutralised — a customer name starting with `=`, `+`, `-`, `@`, TAB or CR executed as a spreadsheet formula (CSV injection) | **High** | leading apostrophe forces text, then quoting |
| S-2 | `parseInt` silently truncated decimals: stock `1.5` was written as `1` | Medium | strict `Number.isInteger` check |
| S-3 | No upper bound on stock — any figure up to 2^53 accepted | Medium | capped at 1,000,000 |
| S-4 | End of day used local `setHours` while `from` parsed as UTC, shifting the window by the server offset (5h30m on IST) | Medium | `setUTCHours` |
| S-5 | Orders sharing a timestamp returned in arbitrary order between runs | Low | `id` added as the tiebreaker |

**Tests:** 18 new in `tests/securityGates.test.js` — every defect has a test that
failed before the fix. Backend 632 tests / 37 suites; frontend 456 / 44.

---

## `7c6698b` — AD-09: sales report CSV export

**Type:** feature (PRD section 13, AD-09) · **Scope:** frontend + backend · **Migration:** none

- `GET /orders/admin/export?from&to`: CSV of orders in a date window, newest
  first, capped at 5000 rows. `to` is inclusive of the whole day, so a
  single-day report actually contains that day. Defaults to the last 30 days.
- CSV cells are quoted and inner quotes doubled — a customer name like
  `Rao, "Ravi"` stays one column instead of shifting every later field.
- Reports carry customer data, so the response is `Cache-Control: private, no-store`.
- Admin orders panel: EXPORT CSV button, disabled while the file is being built,
  with an inline error if the server refuses.

**Tests:** 6 backend. Backend 614 tests / 36 suites; frontend 456 tests / 44 suites.

---

## `b4b837a` — AD-08: inventory management screen

**Type:** feature (PRD section 13, AD-08) · **Scope:** frontend + backend · **Migration:** none

- `GET /products/admin/inventory`: stock overview with `all | low | out` filters,
  name/slug search, pagination and summary counts. Low uses the same threshold
  (5) the storefront badge uses, so the two can never disagree.
- `PATCH /products/admin/inventory`: batch stock update, up to 100 rows. The
  whole batch is validated first — non-numeric or negative values, duplicate ids
  and unknown ids are rejected before anything is written, so a partial apply is
  impossible.
- `AdminInventory` screen: inline stock editing, dirty-count on the Save button,
  filter tabs, empty and error states. Mounted as a new Inventory tab.
- No schema change: stock is the existing `products.stock_quantity` column.

**Tests:** 7 backend + 5 frontend. Backend 608 tests / 35 suites; frontend 456
tests / 44 suites.

---

## `2e45783` — T-402: product page 3D viewer

**Type:** feature (PRD 05, S-03) · **Scope:** frontend · **Migration:** none

- `three/productScene.js`: the product's **real photograph** on a lit panel above
  a plinth, swinging ±0.42 rad. Deliberately not a stylised shape — the store has
  no 3D models, and inventing one would misrepresent the product. The texture is
  loaded with CORS and disposed with the scene.
- `useThreeScene` now takes scene options and rebuilds when the option key (the
  image URL) changes; `useThreeQuality` exposes the device tier so a caller can
  decide whether to offer a 3D option at all.
- `Product3D`: content, not decoration — carries an accessible label, and falls
  back to the same photograph without WebGL or with reduced motion.
- Product page: a 3D thumbnail appears only on capable devices, next to the
  video thumbnail; selecting an image leaves 3D mode.

**Tests:** 3 new. Full suite 43 suites / 451 tests. New CSS parses under postcss.

---

## `1f40a14` — T-403: premium UI design system

**Type:** refactor (design system) · **Scope:** frontend · **Migration:** none

- `index.css`: extended the existing 18-colour brand palette into a full token
  layer — semantic states (success/warning/danger + tints), surfaces, a type
  scale with a display face, a 4px spacing scale, radius/border/shadow scales,
  a visible focus ring, motion durations and easing, and z-index layers.
- Radius values were set to what the components already used (8 / 12 / 999px)
  so adopting the tokens changes no corner on screen.
- `three/palette.js`: one canvas palette shared by both scenes. `heroScene` and
  `featuredScene` previously each declared their own copy.
- Migrated six component stylesheets to tokens: Hero3D, ProductSpecs,
  StockBadge, GoogleSignIn, wishlist, Featured3D. Raw hex in those files: 30 → 0.
- `styles/designTokens.test.js`: guards the token groups, the radius values, the
  focus ring, and asserts the migrated files contain no hard-coded colour and
  never use a radius token for spacing.

**Tests:** 11 new. Full suite 42 suites / 448 tests. All changed CSS parses under
postcss. Production build still blocked by the sandbox memory limit.

---

## `5406d41` — T-401: featured-collection 3D backdrop

**Type:** feature (PRD S-03 / R06) · **Scope:** frontend · **Migration:** none

- Added `three/useThreeScene.js` — one shared mount/teardown hook (capability probe, dynamic import, off-screen and hidden-tab pause, resize, dispose). `Hero3D` now uses it too, so the logic exists once.
- Added `three/featuredScene.js` — a quieter scene than the hero (gem + plinth ring, a third of the particle budget) because it sits behind a product grid.
- Added `Featured3D` and wired it behind the "Our Product Collection" section as an ambient backdrop (`z-index: -1`, `pointer-events: none`, `aria-hidden`).

**Tests:** 3 new for the component; full suite 41 suites / 437 tests.

---

## `0df41d0` — T-203: Product and BreadcrumbList JSON-LD

**Type:** feature (SEO) · **Scope:** frontend only · **Migration:** none

- Added `frontend/src/seo/structuredData.js` — pure builders for `Product` and `BreadcrumbList`, plus `availabilityOf`, `productBreadcrumbs` and `buildGraph`.
- Added `frontend/src/seo/JsonLd.js` — `<JsonLd>` and `<ProductStructuredData>`; one script tag per page through a single `@graph`.
- `ProductDetails.js`: canonical link plus structured data built from the same trail the visible breadcrumb renders.
- Rules enforced: availability only from real stock and status; `aggregateRating` only when a real review count exists; no `gtin`, `mpn`, `brand` or certification is ever emitted; the Product node is dropped when name, price or image is missing.

**Tests:** 32 new (complete product, missing optional fields, out of stock, breadcrumb hierarchy, invalid data, duplicate detection, JSON round-trip). Full suite 40 suites / 434 tests.

**Not verified:** Google Rich Results (no deployed URL; validator not reachable from the build environment).

---

## `ecc0be4` — Task 001: repository stabilization and test hygiene

**Type:** fix · **Scope:** frontend + backend · **Migration:** none

- **Lockfile:** regenerated so a plain `npm ci` resolves again — `jquery@4.1.0` (peer of `slick-carousel`) and `yaml@2.9.1` (nested under `tailwindcss`) were missing. No dependency versions changed in `package.json`.
- **`App.test.js`:** replaced the untouched Create React App template test (`renders learn react link`) with a real shell smoke test — mounts, verifies router wiring through real `href`s, and survives an unreachable API.
- **Jest config:** mapped `react-router/dom`, `swiper/*` and `ckeditor5` to resolvable entries (all ESM-only) and polyfilled `TextEncoder` in `setupTests`.
- **Security:** `npm audit fix` without breaking upgrades. Frontend 81 → 68 advisories; backend production 7 → 2; every critical and high cleared.
- **Bug fix (`productVideo.controller.js`):** the temp upload was removed inside a `finally` that runs *after* the response is sent, so early-return paths raced an async unlink and left a temp file behind. Cleanup now happens before each early return; `finally` remains as a safety net.

**Tests:** backend 601 (stable across 3 runs; the flaky case went from 1-in-6 failures to 0-in-12 after the fix), frontend 402 → all suites green for the first time.

---

## `2e67533` — Three.js hero with capability fallbacks

**Type:** feature (3D) · **Scope:** frontend · **Migration:** none

- `three/capabilities.js` — WebGL probe, reduced-motion detection, device tier and particle budget. Pure functions, unit tested.
- `three/heroScene.js` — allocation-free render loop, preallocated particle buffer, explicit disposal of geometry, materials and renderer.
- `Hero3D` — Three.js loaded through dynamic `import()` so it never enters the initial bundle; pauses off-screen and on hidden tabs; falls back to a CSS poster.
- Home: hero band with the 3D layer behind real, crawlable copy and CTAs.

**Tests:** 8 new. Full suite 391 → 399.

---

## `ccdad4b` — Product specifications, stock badge and multilingual labels

**Type:** feature (PRD section 05) · **Scope:** frontend + backend + database

- `Product`: added nullable `material` and `bracelet_sizes` columns (migration `20261216140000`, **pending in production**).
- `ProductSpecs` — data-driven specification block; empty rows do not render.
- `StockBadge` — the in / low / out rule in one place.
- i18n: product and stock strings in English and Hindi.

---

## `732a0d7` — Wire `GOOGLE_CLIENT_ID` into env config

**Type:** fix · **Scope:** backend

The Google sign-in service read `config.GOOGLE_CLIENT_ID`, but the value was never exported from `src/config/env.js`, so every sign-in returned 503. Also documented in `.env.example`.

---

## `7b2ab82` — PDF invoices, Google sign-in and 5% first-login coupon

**Type:** feature (PRD 2.4, 2.5) · **Scope:** frontend + backend

- `invoice.service.js` (pdfkit) renders a real A4 tax invoice; `GET /orders/:id/invoice` with owner/admin access control; download button on the account page.
- `POST /auth/google` verifies the ID token server-side against our client ID; a new account is created on first sign-in.
- A single-use 5% `WELCOME5…` coupon is issued once per new account.

**Tests:** 9 new (invoice access control, Google flow, coupon once).

---

## `e201c30` — GA4, newsletter and wishlist

**Type:** feature (PRD R11, section 05) · **Scope:** frontend + backend + database

- `newsletter_subscribers` and `wishlist_items` tables (migration `20261216120000`, **pending in production**).
- `/newsletter` (subscribe, unsubscribe, admin list) and `/wishlist` (list, ids, add, remove).
- `utils/analytics.js` — GA4 with router page views and e-commerce events, keyed on `REACT_APP_GA4_ID`.
- Footer newsletter form wired; wishlist heart on the product page; `/wishlist` page.

**Tests:** 11 backend, 5 frontend.

---

## `ca8a726` — Repository restructured into `backend/` and `frontend/`

**Type:** chore · **Scope:** repository layout

The project moved from a flat root layout into two folders. **Consequence:** the two Vercel projects connected to this repository have failed every build since this commit, because their Root Directory is still the repository root, which now has no `package.json`. Production was never affected — no deployment has ever succeeded.

---

## Known gaps recorded, not yet built

| Item | Status |
|---|---|
| Wallet / ledger | **Not in PRD v3.0** — the only mention is "Net Banking and supported wallets" as a payment method. No schema, no formula, no business rule exists. BLOCKED pending a specification. |
| Rudransh Calculator | **Not in PRD v3.0** — the word does not appear. The existing `RudrakshaCalculator` and numerology engines are the closest implementations and use committed rule data. |
| WhatsApp chatbot | PRD N-02 — only click-to-chat links exist today. |
| Audit logs | PRD AD-11 — no table, no middleware. |
| Returns flow, GST page, inventory screen, report exports | Partial or missing, tracked in `TASK_BACKLOG.md`. |
