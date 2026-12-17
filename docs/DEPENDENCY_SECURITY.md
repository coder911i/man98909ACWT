# Dependency Security Findings

Recorded from `npm audit` on the frontend. Nothing here is estimated.

## Result

**70 unique vulnerabilities: 1 critical, 16 high, 49 moderate, 4 low.**

## Where they actually live

Every one is in the **build toolchain or dev dependency tree**, not in the
JavaScript shipped to a browser:

| Package | Severity | Path | Runtime exposure |
|---|---|---|---|
| `websocket-driver` | Critical | `webpack-dev-server` | **None** — dev server only, never in a production bundle |
| `@svgr/webpack` → `svgo` | High | `react-scripts` | Build time only |
| `postcss` | High | `react-scripts` | Build time only |
| `bfj` → `jsonpath` | High | `react-scripts` | Build time only |
| `nth-check`, `css-select` | High | `react-scripts` | Build time only |
| `@jest/*` | Moderate | test runner | Test time only |

This matters for how the risk is described. A `postcss` parsing bug cannot be
exploited by a customer browsing the shop; it could affect a build. Saying
"70 vulnerabilities" without that distinction would overstate the danger to
visitors and understate the real issue, which is toolchain maintenance.

## The honest conclusion: this cannot be fixed by an upgrade

`npm audit fix --force` reports it will **install `react-scripts@0.0.0`** — a
placeholder version. Running it would destroy the build toolchain, not repair it.
`npm audit fix` without `--force` has no path to these fixes at all.

The root cause is that **Create React App is unmaintained**. `react-scripts@5.0.1`
was last released in 2022 and its dependency tree has drifted into known CVEs with
no patched release coming. Pinning, overriding or patching individual transitive
packages would be whack-a-mole against a tree nobody is maintaining.

## Recommended fix

**Migrate from CRA to Vite.** That is a real project, not a batch:

- Replaces the whole `react-scripts` tree, removing most of these findings outright.
- **Correction:** I expected this to also solve the build problem. It does not — see
  the update at the end of `BUILD_NOTES.md`. Vite was installed and tried; it fails
  with the same WASM out-of-memory error, because the limit is the container rather
  than the bundler. The migration is still worth doing for the vulnerability and
  maintenance reasons above, but it is not a build fix.
- Requires touching the entry point, env variable names (`REACT_APP_*` → `VITE_*`),
  and the test runner setup. Every page and component stays as it is.

It should be scheduled as its own batch with a full regression run, not folded into
a UI batch.

## What was NOT done, and why

- `npm audit fix --force` was **not** run: it would install `react-scripts@0.0.0`
  and break the build.
- No transitive package was force-overridden: that trades a documented CVE for an
  undocumented breakage.
- The backend tree was audited separately (see below) and the one runtime
  vulnerability was fixed safely.

## Interim risk position

For a public storefront the runtime exposure is effectively nil, because none of
these packages ship in the browser bundle. The risk is to the build machine and to
whoever runs the dev server on an untrusted network. That is manageable short term
and unacceptable long term.


---

# Backend audit

**21 moderate, 0 high, 0 critical** — a much better position than the frontend.

Most were `jest` and its `@jest/*` packages: test-only, never loaded by the running
server.

One was a genuine runtime dependency: **`express` → `qs`**, a denial-of-service
class issue in query-string parsing. That one is reachable by any request, so it
mattered.

`npm audit fix` (without `--force`) resolved it, because a semver-compatible `qs`
was available. Result:

| | Before | After |
|---|---|---|
| Total | 21 | **19** |
| Critical / High | 0 / 0 | 0 / 0 |
| `express` vulnerable | yes | **no** |
| `qs` vulnerable | yes | **no** |

Only `package-lock.json` changed (8 insertions, 24 deletions). No source file, no
`package.json` dependency version.

Verified after the change: backend **993 tests across 85 suites, all pass**.
