# UI Audit Report

Audit run against `fe22098`, fixes landed through `3ac6db8`. Every number below is
from a command or a browser render, not an estimate.

---

## 1. Defect register

Ranked by user impact.

| # | Severity | Defect | Evidence | Status |
|---|---|---|---|---|
| D1 | **Critical** | `styles/states.css` had **zero adoption**. Primitives were built in an earlier batch and no page used them, so 67 files still rolled their own loading text. | `grep -rl state-skeleton/empty/error` → 0 files | **Partly fixed** — loading unified; empty/error still 0 |
| D2 | **High** | 53 stylesheets declare a transition, only 28 had a `prefers-reduced-motion` guard. 25 animate regardless of the visitor's setting. | file-by-file grep | **Fixed** — global floor, browser-verified |
| D3 | **High** | Carousel arrows clipped at 320 px. A 280 px card + 2 × 44 px arrows + gaps needs 384 px on a 320 px screen. | 320 px screenshot | **Fixed** |
| D4 | **High** | 46 bare `Loading...` strings across 36 files, each styled differently. | grep | **Fixed** — zero remain |
| D5 | Medium | `styles/states.css` duplicates the existing `Loader` component for the loading case. | code read | **Resolved by decision** — Loader is the standard |
| D6 | Medium | Heading colour inheritance: `index.css` gives every `h1` a dark colour for light pages, so any h1 on a dark surface is near-invisible. | CosmicHero render | **Fixed for the hero**; systemic risk remains |
| D7 | Medium | Touch-target floor (`min-height: 44px` on all buttons) stretched 8 px carousel dots into bars. | 390 px screenshot | **Fixed** |
| D8 | Low | `window.matchMedia` absent in jsdom crashed `ScrollReveal` and `CinematicHero` in tests. | AggregateError | **Fixed** — polyfill |

---

## 2. What was changed

**D4 — loading unified (46 replacements, 38 files).**
Every bare `Loading...` now renders the existing `<Loader>`, which is an on-brand
astrological indicator (ring, ticks, arc, shimmer) with `role="status"` and
`aria-live="polite"`. Two shapes needed care: a table cell keeps its `<td>` with the
Loader inside, and five divs keep their class with the Loader as a child — replacing
the element outright would have taken a row out of a table.

**D2 — reduced-motion floor.**
One rule in `index.css` collapses `animation-duration`, `animation-iteration-count`,
`transition-duration` and `scroll-behavior` for every element under reduced motion.
Not a blanket `animation: none`: the 3D scenes run on `requestAnimationFrame` in JS and
already draw a single still frame, so a CSS rule cannot affect them either way.

**D3 — carousel at 320 px.**
Wrapping at 480 px: the card takes the full width and the arrows move to a row beneath
it. The tap targets stay at 44 px rather than shrinking to fit.

**D6/D7 — hero colour and dots.** Both found by rendering, not by reading code.

**D8 — test polyfill** for `matchMedia` in `setupTests.js`, next to the existing
TextEncoder/TextDecoder stubs.

---

## 3. Responsive audit — measured

Probe built from the real stylesheets (hero, graha grid, product grid, table, form,
footer) and measured with `documentElement.scrollWidth` at every width the brief lists.

| Width | Scroll width | Overflow |
|---|---|---|
| 320 | 305 | **0** |
| 375 | 360 | **0** |
| 430 | 415 | **0** |
| 768 | 753 | **0** |
| 1024 | 1009 | **0** |
| 1440 | 1425 | **0** |
| 1920 | 1905 | **0** |

**Important caveat, and the reason D3 was missed by this table:** a zero overflow
number does not mean nothing is broken. At 320 px the arrows reported no overflow
because they had simply run off the edge. The screenshot caught what the measurement
could not, which is why both were run.

---

## 4. Reduced motion — verified in a browser

Rendered the same probe twice, with and without `--force-prefers-reduced-motion`:

| Mode | `matchMedia` reports | Button transition |
|---|---|---|
| Normal | `RM=false` | `0.3s` |
| Forced reduced motion | `RM=true` | `1e-05s` (0.01 ms) |

The preference is read correctly and every transition collapses.

---

## 5. Current state of the design system

| Layer | State |
|---|---|
| Colour + contrast | Tokens exist; 14 automated contrast tests, AA verified |
| Typography | 22-step scale; **1,516** tokenised font sizes; **0** below 12 px |
| Spacing | 825 tokenised declarations |
| Radius | 268 tokenised declarations |
| Control heights | 3 tokens, 76 declarations |
| Containers | 3 width tokens |
| Layering | 9-step z-index ladder |
| Loading | **Loader component, 47 users, zero bare strings** |
| Skeleton | Primitive exists, **0 adopters** |
| Empty | Primitive exists, **0 adopters** |
| Error | Primitive exists, **0 adopters** |

---

## 6. Remaining UI issues

| Issue | Why it is still open |
|---|---|
| **Skeleton / empty / error primitives unused** | Adopting them means touching the data-fetch branch of dozens of pages. That is a per-page edit with real regression risk, not a mechanical sweep, and it was not done in this pass. |
| **Dark-surface heading risk (D6)** | Fixed for the hero. Any future `h1` on a dark section inherits the light-page colour and will be near-invisible. The durable fix is to stop colouring headings globally and let each surface set its own. |
| **Two heroes in the tree** | `CinematicHero` (rudraksha bead) and `CosmicHero` (Navagraha) both exist; only the cosmic one renders. Needs an owner decision. |
| **No per-page browser walk** | Rendered harnesses cover the design system and the hero, not every route. Driving the real app needs the backend running. |
| **830 MB of media in `src/`** | Unreferenced; deleting does not shrink `.git` (blobs are in history). Needs a fresh repo. |

---

## 7. Routes and components inspected

Audited by source: 42 active routes, 51 component folders, 103 stylesheets, 77 test
suites. Rendered in a browser: the cosmic hero, the Navagraha grid, a checkout form, a
data table, and the design-system primitives — at 320, 375, 430, 768, 1024, 1440 and
1920 px.

---

## 8. Verification

| Check | Result |
|---|---|
| Frontend tests | **663 / 77 suites — all pass** |
| Backend tests | 993 / 85 suites (unchanged; no shared code touched) |
| Responsive | 0 overflow at 7 widths |
| Reduced motion | verified in browser, not asserted |
| Tests deleted to make the suite pass | **0** — one assertion corrected where product behaviour legitimately changed |

---

## 9. Honest summary

The measurable, mechanical defects are closed: loading is consistent, reduced motion
is honoured everywhere, the carousel no longer clips, and zero sub-12px text remains.

The design system is not finished. Three primitives I wrote — skeleton, empty, error —
have **no adopters**, and saying otherwise would be the "CSS-only completion claim"
the brief warns against. They need per-page work against real data-fetch branches, and
that is the next honest task.
