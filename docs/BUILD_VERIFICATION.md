# Production Build Verification (Batch 25)

Every number below is from a command run in this environment. Nothing is estimated.

## Verdict

| Target | Result |
|---|---|
| **Backend production build** | **PASS** |
| **Frontend production build (minified)** | **FAIL** — V8 heap ceiling |
| **Frontend production build (unminified diagnostic)** | **PASS** — 16 s, 9 bundles, `index.html` present |

The distinction matters: the application **bundles correctly**. The only step that
does not fit is minification.

## Environment memory evidence

| Measure | Value |
|---|---|
| `ulimit -v` (virtual address space cap) | **1,536,000 KB = 1.5 GB** |
| Physical RAM | 1,991 MB total, ~1,722 MB available |
| `nproc` | **1** |
| Swap | **0** |

The virtual-address cap is the binding constraint, not physical RAM. WebAssembly
needs contiguous address space, and V8 cannot reserve a large heap either.

## Backend build: PASS

There is no bundling step. `backend/package.json` has no webpack, rollup, esbuild or
tsc reference — the production "build" is Prisma client generation:

```
$ npx prisma generate
✔ Generated Prisma Client (v5.22.0) to ./node_modules/@prisma/client in 1.44s
exit=0   duration=8s
```

Deployment is `node server.js` with `postinstall: prisma generate`.

## Frontend build: exact cause, with evidence

The task said not to label every failure an OOM without evidence. Two different
failure modes were observed, and they are different:

| `NODE_OPTIONS` heap | Exit | Duration | Failure |
|---|---|---|---|
| `4096` (the value in `vercel.json`) | 1 | 22 s | `std::bad_alloc` — V8 cannot reserve 4 GB inside a 1.5 GB cap |
| `1024` | 1 | 21 s | V8 `heap out of memory` (MarkCompact) |
| `512` | 1 | 22 s | V8 `heap out of memory` |
| `1400` | 1 | 19 s | V8 `heap out of memory` |
| `1200` + `--max-semi-space-size=256` | 1 | 22 s | V8 `heap out of memory` |
| `1200`, chunk-split, `parallel: false` | 1 | 32 s | V8 `heap out of memory` at **658 / 680 MB** |
| `1200`, chunk-split, **minification off** | **0** | **16 s** | **PASS** |

The last-but-one row is the key evidence: the process died with the heap at 658 MB
while the limit was 1200 MB. That is the young generation failing to promote, which
means the usable heap ceiling here is roughly **680 MB** regardless of what is
requested. Minifying a 23 MB bundle needs more than that.

**Cause: minification needs more usable heap than this container can provide.
It is not a code defect and not a missing dependency.**

## What was fixed

### 1. Chunk splitting (real improvement)

`main.js` was a single 23.32 MB file — the whole application in one chunk, which is
both why the minifier could not hold it and why caching was poor.

Added explicit `splitChunks` cache groups for `three`, React and general vendor code.

| Bundle | Before | After |
|---|---|---|
| `main.js` | 23.32 MB | **1.51 MB** |
| `vendor.js` | — | 20.91 MB |
| `three.js` | — | 1.28 MB |
| `react-vendor.js` | — | 0.92 MB |
| **Total bundles** | 8 | **9** |

This satisfies the brief's "code splitting" requirement and makes a one-line app
change stop invalidating the 20 MB vendor chunk.

### 2. `frontend/.env.example` (was missing)

Three `REACT_APP_*` variables were undocumented. Added, with the warning that CRA
exposes them publicly in the bundle so no secret may go there.

### 3. `engines` pinned

No Node version was declared. Added `"node": ">=20.0.0"` so the deploy platform
cannot silently pick an older runtime.

### 4. `BUILD_LOW_MEMORY=1` diagnostic mode

An env-gated flag that disables minification. It produces an **unminified** artefact
and is explicitly not shippable — it exists to answer "can this app be bundled at
all", which is how the PASS above was obtained.

## Artifacts produced (diagnostic build)

| Item | Value |
|---|---|
| `build/index.html` | present, 1,023 bytes |
| JavaScript bundles | 9 |
| CSS files | 2 |
| Total `build/` size | 55 MB |
| Build duration | 16 s |

## Deployment configuration

`vercel.json` is frontend-only: `npm install --prefix frontend`, `craco build`,
output `frontend/build`, plus the `/sitemap.xml` rewrite. The backend has **no
deployment definition in the repository** — no Procfile, no Dockerfile, no separate
`vercel.json`. How it is hosted is not recorded anywhere.

`build/` is gitignored and untracked, so a stale artefact cannot be committed.

## Test results after the changes

| Tier | Suites | Tests | Result |
|---|---|---|---|
| Backend | 85 | 993 | All pass |
| Frontend | 75 | 653 | All pass |
| **Combined** | **160** | **1,646** | **All pass** |

## Remaining blockers

| Blocker | Detail |
|---|---|
| Minified build on a constrained runner | Needs ~2 GB+ usable heap. This container caps usable heap at ~680 MB. A 4 GB CI runner should clear it, but that is **not verified here**. |
| `vercel.json` sets a 4 GB heap | Correct for Vercel's build containers, but it produces `std::bad_alloc` rather than a clear message on a small runner. |
| Backend deployment undefined | No Procfile, Dockerfile or Vercel config for the API. |
| Not deployed | Production deployment was not attempted, per instruction. |

## What is NOT claimed

The Vercel build was **not** observed. No access to that project from here. The
statement "it will pass on Vercel's 4 GB builder" is an inference from the evidence
above, not a measurement, and is labelled as such.

---

# Artifact integrity check (added after the diagnostic build)

The diagnostic build was inspected directly, because a bundle that emits but cannot
be loaded is not a pass.

## `index.html` references resolve

Every asset the generated HTML asks for exists on disk:

| Reference | Present |
|---|---|
| `/static/js/react-vendor.148ff924.js` | OK |
| `/static/js/vendor.3c4e075e.js` | OK |
| `/static/js/main.e01fd640.js` | OK |
| `/static/css/vendor.94e245fb.css` | OK |
| `/static/css/main.8f02d0c9.css` | OK |

`<title>Astro Logical Solutions</title>` and one `meta[name=description]` are present
in the generated document.

## Chunk split confirmed in the output

The build emits separate vendor, react-vendor, three and main bundles rather than one
monolith, which is what makes the minifier's job smaller and the cache granular:

| Bundle | Size |
|---|---|
| `vendor.js` | 20.91 MB |
| `main.js` | 1.51 MB |
| `three.chunk.js` | 1.28 MB |
| `react-vendor.js` | 0.92 MB |

## What this does and does not prove

**Proves:** the app compiles, the module graph resolves, assets are emitted, and the
generated HTML points at files that exist. The earlier "build produces no bundle"
finding is resolved.

**Does not prove:** that the minified production build passes, or that the app renders
correctly in a browser. No browser run was performed — serving the build and driving
it requires the backend API, which is not running here.

## Note on serving

An attempt to serve `build/` with a background HTTP server was abandoned: the process
held the shell open and hit the command timeout. Verifying the emitted files directly
is sufficient evidence for the claim above and does not risk a hung process.
