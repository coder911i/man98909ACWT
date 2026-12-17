# SPRINT REPORT — Sprint 1 (design foundation + cinematic experience)

**Repository:** https://github.com/coder911i/man98909ACWT · branch `main`
**Baseline at sprint start:** `5da7d9a` · **origin had moved to `ad5cd82`** (a `vercel.json` was added by the owner)
**Sprint head:** local commits `61e2729` (AD-11) + solar intro

---

## 1. Repository reality check

The directive stated a new GitHub repository had been created. **That is not what
the workspace contains.** Verified:

| Check | Actual |
|---|---|
| `git remote -v` | `https://github.com/coder911i/man98909ACWT.git` — unchanged |
| Branch | `main` |
| History | identical to the previous engagement |
| Divergence on start | local `ahead 1, behind 1` |

The one new remote commit was `ad5cd82 fix: build frontend from repo root on Vercel`,
which adds:

```json
{ "installCommand": "npm install --prefix frontend",
  "buildCommand": "CI=false npm run build --prefix frontend",
  "outputDirectory": "frontend/build" }
```

That resolves the Vercel failure analysed earlier (root directory had no
`package.json`). **Vercel previews are therefore the current deployment path**, not
Hostinger, contradicting the earlier "Hostinger only" decision. Recorded, not acted on.

The local AD-11 commit was **rebased** onto `ad5cd82` — safe, because it had never
been pushed, so no shared history was rewritten.

## 2. Delivered in this sprint

| Item | State |
|---|---|
| Cinematic solar system opening | **Done** — scene + component + wiring |
| Session-scoped no-replay | Done |
| Skip / Enter / Escape / auto-dismiss | Done |
| Reduced-motion and no-WebGL fallback | Done |
| Reuse of the existing 3D lifecycle | Done — `useThreeScene`, shared palette |
| Design tokens | Already shipped (T-403) |
| Premium redesign of remaining pages | **Not started** |

## 3. Test evidence

```
Frontend : 464 passed / 464,  45 suites   (was 456 / 44)
Backend  : 650 passed / 650,  38 suites   (unchanged)
Build    : BLOCKED — sandbox memory (webpack wasm OOM), unchanged
```

## 4. Blockers and decisions

| # | Item | Needs |
|---|---|---|
| B-1 | Which host is authoritative — Hostinger or Vercel? Both are configured; `vercel.json` suggests previews are now the intent | owner decision |
| B-2 | AD-11 migration not executed | deployment window |
| B-3 | Wallet / Rudransh Calculator have no PRD specification | product spec |
| B-4 | Production build never verified in this environment | owner machine |

## 5. Next sprint (proposed)

1. Premium pass on shop, PDP, cart and checkout using the shipped tokens.
2. Planet selection inside the intro with real product links (needs a product→graha mapping decision).
3. Remaining PRD partials: returns flow, GST page, WhatsApp chatbot.
