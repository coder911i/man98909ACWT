# QA Results — Batches 0–9

Recorded from actual command output. Nothing here is estimated.

## Test suites

| Tier | Suites | Tests | Result |
|---|---|---|---|
| Backend | 85 | 993 | All pass |
| Frontend | 75 | 653 | All pass |
| **Combined** | **160** | **1,646** | **All pass** |

Frontend grew from 617 to 653 tests during this work: +12 SEO helpers, +14 contrast
guards, +10 Article schema.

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

### Re-run after the CSS tokenisation batches

Batches 27-32 changed 2,336 declarations mechanically (1,243 font sizes, 825 spacing,
268 border-radius) plus glass on every remaining page group. That is enough churn to
warrant re-measuring rather than trusting the earlier result.

Re-ran the probe against the updated stylesheets at 320, 375, 430, 768 and 1280 px:

| Viewport | Scroll width | Overflow |
|---|---|---|
| 320 | 320 | **0** |
| 375 | 375 | **0** |
| 430 | 430 | **0** |
| 768 | 768 | **0** |
| 1280 | 1280 | **0** |

No regression.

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

## Accessibility

| Check | Result |
|---|---|
| Text below 12px | 0 (was 152 across 23 stylesheets) |
| Contrast, body text on white | 14.02:1 |
| Contrast, link on white | 4.81:1 (was 4.21 — failed AA, fixed) |
| Contrast, white on deep blue | 10.05:1 |
| Skip-to-content link | present (WCAG 2.4.1) |
| Reduced-motion for autoplay video | honoured (WCAG 2.2.2) |
| Form inputs with no accessible name | 0 (8 fixed) |

14 automated contrast tests now read the real palette tokens and fail if a pair
drops below AA, so the blue-600 regression cannot come back silently.

## Links

Every internal `to=` / `href=` compared against the real router: **6 were broken**,
all fixed. Three pointed at routes that do not exist (`/refund`,
`/service/kundli-reading`, `/course/numerology`); three were case mismatches that
break on a full page load. Re-run reports 0.

## Structured data

Product, Offer, AggregateRating, Review, BreadcrumbList, Organization, WebSite,
FAQPage and now **Article** for blog posts. Nothing fabricated: reviews require a
body and an author, ratings outside 1–5 are dropped, dates are omitted rather than
guessed.

## Not verified

| Item | Why |
|---|---|
| Production build | Needs 2.5–3 GB; this container has 1.9 GB. See `docs/BUILD_NOTES.md`. |
| Full browser E2E | No bundle, so no app to drive. Playwright not yet added. |
| Lighthouse scores | Requires a served build. Not run, not invented. |
| Visual check of every page | Only foundation and component harnesses could be rendered. |
