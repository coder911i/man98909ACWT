# PROJECT MASTER PLAN — AstroLogical Solutions

**Repository:** https://github.com/coder911i/man98909ACWT · branch `main`
**Code state at plan revision:** `ecc0be4`
**PRD:** AstroLogical_Solutions_Complete_PRD v3.0 — 33 pages, 14 Dec 2026 (supplied; not substituted by the matrix)
**Hosting:** Hostinger only — frontend, backend and MySQL. Vercel is not used.
**Revision:** 2 — Vercel removed from all deployment paths

---

## 1. Scope statement

This is an **enhancement of a live system**, not a rebuild. The PRD itself states the work is an enhancement of the existing platform and that a Stage 1 audit decides which items are already built, which are fixes, and which are new builds.

Operating rules:

1. Existing working functionality is preserved unless there is proof it is obsolete.
2. No feature is marked complete without evidence (test output, HTTP response, or a recorded run).
3. No production change without explicit approval.
4. No push while a deployment path is unverified.

---

## 2. Verified architecture

```
                 astrologicalsolutions.in                astrologicalsolutions.astrologicalsolutions.in
                          │                                                  │
             ┌────────────▼─────────────┐                       ┌────────────▼─────────────┐
             │  Static frontend          │                       │  Node.js API              │
             │  CRA build/ at docroot    │                       │  Express · PM2 · :5000    │
             │  Apache/LiteSpeed         │                       │  /home/<acct>/domains/    │
             │  .htaccess: SPA + HTTPS   │                       │  <domain>/nodejs/         │
             └───────────────────────────┘                       └────────────┬─────────────┘
                                                                             │ Prisma
                                                                  ┌──────────▼──────────┐
                                                                  │  Hostinger MySQL     │
                                                                  └──────────────────────┘
```

Evidence for every line is in `ARCHITECTURE_DOCUMENTATION.md`.

| Component | Technology | Scale |
|---|---|---|
| Frontend | React 18, Create React App | 73 pages, 37 components, 27 API clients |
| Backend | Node 20, Express, Prisma | 29 route files, 27 controllers, 28 services, 153 endpoints |
| Database | MySQL via Prisma | 38 models, 11 enums, 24 migrations (2 pending) |
| Process manager | PM2, fork mode, 1 instance | `backend/ecosystem.config.js` |
| Tests | Jest (backend), react-scripts test (frontend) | 34 + 38 suites · 601 + 402 tests |

---

## 3. Phases

| Phase | Goal | Exit criteria | State |
|---|---|---|---|
| 0 | Baseline and protection | Baseline recorded, suites green, lockfile consistent | **DONE** (`ecc0be4`) |
| 1 | Deployment path verified | hPanel values recorded, backup + rollback proven on a non-production target | BLOCKED — needs hPanel |
| 2 | Built-but-unverified features proven | Newsletter, wishlist, invoice, Google sign-in exercised against a real deployment | Blocked on Phase 1 |
| 3 | PRD gaps — customer facing | Returns flow, GST page, structured data, WhatsApp chatbot, support tickets | Not started |
| 4 | PRD gaps — operations | Inventory screen, report export, audit log, newsletter admin | Not started |
| 5 | Experience | Premium UI pass, remaining 3D scenes, accessibility | Partly started (hero 3D shipped) |
| 6 | Hardening and release | Dependency debt, performance budget, integration tests, staged release | Not started |

---

## 4. Definition of done

A task is complete only when all seven hold:

1. Follows existing conventions (controller/service/route split, small components)
2. Has automated tests, and they pass
3. Existing suites still pass (baseline 601 backend / 402 frontend)
4. No regression in a working feature
5. Verified by running it, not by reading the code
6. Recorded in `TASK_BACKLOG.md` with the commit hash
7. Deployment impact stated (env vars, migrations, static assets)

---

## 5. Engineering standards

- **Money, auth and inventory are backend-only.** The frontend never computes a total that the server trusts; `orderItemPricing` reprices every order.
- **No invented formulas or business rules.** The Rudraksha and Mobile Numerology engines use the rules already in `src/services/*/data.js` and `rules.defaults.js`. New rules require a written source.
- **C++/WASM only with a benchmark.** Current engines are pure JavaScript over small rule tables; a native module would add build complexity to a shared-host PM2 deployment for no measured gain. Revisit only if profiling shows a hot path above 50 ms.
- **Secrets never leave the server.** `DATABASE_URL`, PayU salt, SMTP and Shiprocket credentials stay in hPanel environment variables.

---

## 6. Risk register

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R1 | `frontend/.htaccess` is outside `public/`, so `npm run build` does not include it | SPA deep links 404 after a naive deploy | Deploy step must place `.htaccess` in the document root and verify a deep route |
| R2 | Hostinger Git deploy replaces the app folder | Admin-uploaded images deleted | `UPLOADS_DIR` must point outside the app folder (already documented in `backend/README.md`) |
| R3 | Two Vercel projects still connected to the repo | Failed builds on every push, noise and confusion | Leave untouched for now; owner may disable later |
| R4 | 635 MB repository | slow clone/CI | media to LFS or object storage later |
| R5 | `frontend/.env` tracked in git | public keys | rotate, then untrack |
| R6 | 2 pending migrations | new features 500/503 in production | apply in a maintenance window with a dump taken first |
| R7 | Dependency debt (frontend 68 advisories, backend 2) | security exposure | staged upgrades, never `--force` |

---

## 7. Working agreement

- One task at a time, each independently testable
- Owner approves every production action in writing
- Deployment stays deferred until hPanel access, backup and rollback are verified
- Any task that cannot be verified is marked BLOCKED, never DONE
