# QA Results — Batches 0–9

Recorded from actual command output. Nothing here is estimated.

## Test suites

| Tier | Suites | Tests | Result |
|---|---|---|---|
| Backend | 85 | 993 | All pass |
| Frontend | 73 | 629 | All pass |
| **Combined** | **158** | **1,622** | **All pass** |

Frontend grew from 617 to 629 tests during this work (+12 SEO helper tests).

## Responsive overflow probe

A harness built from the real stylesheets (`index.css`, `liquid-glass.css`,
`Home.css`, `Checkout.css`, `CartDrawer.css`, `AdminDashboard.css`,
`Address.css`) with realistic patterns — card grid, form, data table, long URL.
It measures `documentElement.scrollWidth` against `window.innerWidth` at load.

| Viewport | Scroll width | Overflow |
|---|---|---|
| 320 px | 305 | **0** |
| 360 px | 345 | **0** |
| 375 px | 360 | **0** |
| 390 px | 375 | **0** |
| 430 px | 430 | **0** |
| 768 px | 768 | **0** |
| 1280 px | 1280 | **0** |

No horizontal overflow at any required width.

## Dead code analysis

Every one of the 51 component folders is referenced outside its own directory.
**Zero unused components.**

The first pass reported `AnnouncementBar` and `Hero3D` as unused. That was wrong:
the check searched for the path `components/<Name>`, but imports use relative
paths (`../AnnouncementBar/AnnouncementBar`). Re-checking by component name
showed both are live — `AnnouncementBar` is rendered by `Header`, and `Hero3D` is
referenced by `designTokens.test.js`. Nothing was deleted.

## CSS validity

All 97 stylesheets parse. Verified after every batch.

## Accessibility floor

- 152 declarations below 12px were raised to `var(--fs-legal)`. Zero remain.
- Autoplaying video now respects `prefers-reduced-motion` via
  `hooks/usePrefersReducedMotion.js` (WCAG 2.2.2).
- Focus ring, reduced-motion CSS and dialog semantics were already present.

## SEO coverage (after Batches 8, 10–14)

| Measure | Result |
|---|---|
| Routed components | 36 |
| With an SEO head | 36 |
| **Coverage** | **100%** |

Breakdown:
- 15 pages already had Helmet before this work.
- 19 gained a head during Batches 10–14 (11 in one pattern batch, 4 hand-patched,
  3 private pages given noindex, 1 landing page indexed).
- `MobileNumerology.js` is a three-line re-export of `MobileNumerologyLanding`,
  which carries the head, so it counts as covered.

Indexed pages get a canonical, Open Graph and Twitter metadata. Private surfaces
are explicitly noindex: admin login, admin dashboard, account, wishlist, checkout,
order confirmation, confirm-order, search results, booking steps, recorded course.

## Not verified

| Item | Why |
|---|---|
| Production build | Needs 2.5–3 GB; this container has 1.9 GB. See `docs/BUILD_NOTES.md`. |
| Full browser E2E | No bundle, so no app to drive. Playwright not yet added. |
| Lighthouse scores | Requires a served build. Not run, not invented. |
| Visual check of every page | Only foundation and component harnesses could be rendered. |
