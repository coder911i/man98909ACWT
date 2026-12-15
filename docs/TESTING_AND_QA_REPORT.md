# TESTING AND QA REPORT — AstroLogical Solutions

**Code state:** `ecc0be4` · **Date:** 2026-12-15 · **Environment:** sandbox (Linux, Node 20)

---

## 1. Summary

| Area | Suites | Tests | Status |
|---|---|---|---|
| Backend (Jest + supertest) | 34 / 34 | 601 / 601 | **PASS** |
| Frontend (react-scripts test) | 38 / 38 | 402 / 402 | **PASS** |
| Backend syntax check (`node --check`, all `src/**/*.js`) | — | 200 files | **PASS** |
| Frontend production build | — | — | **BLOCKED** (sandbox memory) |
| Integration / E2E | — | — | **NOT RUN** (no deployed target) |

Baseline before Task 001: 601 backend (1 flaky), 399 frontend with 1 failing suite.
After Task 001: 601 backend (stable), 402 frontend, **all suites green**.

---

## 2. Evidence

### Backend — three consecutive full runs
```
run 1: 601/601 | suites 34/34
run 2: 601/601 | suites 34/34
run 3: 601/601 | suites 34/34
```

### Frontend — full suite
```
Test Suites: 38 passed, 38 total
Tests:       402 passed, 402 total
```

### Flaky test — root cause and fix
- **Test:** `productVideo.test.js` → "explains what to do when the database table has not been created yet"
- **Frequency:** 1 failure in 6 runs (~17%)
- **Root cause (production bug):** `uploadVideo` removed the temp upload inside a `finally` block, which runs *after* the response is sent. Early-return paths (400 / 404 / 503) therefore raced an async unlink.
- **Fix:** `await discardTemp()` before each early return; `finally` retained as a safety net.
- **Verification:** 0 failures in 12 consecutive runs after the fix.

### Build — blocked, with the exact error
```
RangeError: WebAssembly.Instance(): Out of memory:
Cannot allocate Wasm memory for new instance
    at create (webpack/lib/util/hash/wasm-hash.js:227:3)
    at Compiler.newCompilation (webpack/lib/Compiler.js:1565:26)
```
Occurs during compiler initialisation, before any module is parsed — an environment limit (1.6 GB container), not a code defect. Wasm allocation above 256 MB is impossible here; a trivial wasm instance succeeds.

---

## 3. What the test suite actually covers

| Area | Covered | Notes |
|---|---|---|
| Auth: signup, login, refresh, logout, password/login change | yes | `auth.test.js`, `adminAccount.test.js` |
| Phone OTP flow and switch | yes | `otp.test.js`, `otpSwitch.test.js` |
| Products, options, FAQs, images, video | yes | multiple suites incl. upload edge cases |
| Orders, pricing, address, delete, self-service | yes | `orderPricing`, `orderItemPricing`, `orderSelfService` |
| Coupons and checkout rules | yes | `checkoutRules`, `checkoutApi` |
| Consultations (booking, admin, order) | yes | 3 suites |
| Rudraksha and Mobile Numerology engines | yes | `rudraksha.test.js`, `mobileNumerology.test.js` |
| Newsletter and wishlist | yes | added this engagement |
| Invoice PDF access control | yes | real PDF bytes asserted (`%PDF-`) |
| Google sign-in + first-login coupon | yes | token verification mocked |
| Shiprocket, delivery, messaging, announcements | yes | — |
| **Real HTTP against a deployed environment** | **no** | needs Phase 1 |

---

## 4. Not verified (honest list)

1. No test has run against a deployed backend or a real database.
2. Payment success/failure has never been exercised against PayU sandbox from this work.
3. Shiprocket has never been called from this work.
4. Production build has never completed in this environment.
5. Responsive layouts at 360/768/1440 px have not been checked visually.
6. Accessibility has not been audited beyond the new components.

---

## 5. QA gates for every future task

1. `npx jest` (backend) → 0 failures
2. `CI=true npx react-scripts test --watchAll=false` (frontend) → 0 failures
3. New behaviour has at least one test that would fail without the change
4. Manual verification recorded for anything that touches money, auth or stock
5. `node --check` clean on any new backend file
