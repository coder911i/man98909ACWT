# Dead CSS Analysis

## What was measured

| Measure | Value |
|---|---|
| CSS classes defined | **2,318** |
| Class tokens never mentioned in any JS string | **373** |
| Template-literal `className={...}` usages | **153** |

## Why I did not delete anything

The brief says to prove a class is genuinely unused before removing it, checking
dynamic imports, lazy routes and build configuration. On this codebase, static
analysis cannot reach that standard, and I have already been wrong about it twice in
this project:

- `AnnouncementBar` was reported unused; it is rendered by `Header`.
- `Hero3D` was reported unused; a test references it.
- `address-card` appeared unused; it is a substring of `address-card-actions`, which
  is used.

Each of those was a false positive from a naive grep. A class-name grep cannot see:

1. **Conditional classes** — 153 `className={`...`}` template literals build names at
   runtime, so `oa-confirmed`, `mobile-sidebar` and similar never appear as plain
   strings.
2. **Composition helpers** — a class passed through `clsx`/object keys or a spread
   prop is invisible to string matching.
3. **Attribute selectors** — the stylesheets already use `[class*="..."]` patterns,
   which style a class that may never be written literally.
4. **State classes** — `is-active`, `has-error` and similar are added by JS after an
   interaction.

## What the 373 likely are

A mix, not a clean set. Some are almost certainly leftovers from earlier design
iterations (`.about-features`, `.account-reward-box`). Others are plausibly live
state or variant classes that only the four mechanisms above can produce.

## Recommendation

If this is to be cleaned, do it with a runtime check rather than a grep:

1. Build the app and serve it.
2. Crawl every route with the browser.
3. Record `document.querySelectorAll('[class]')` on each.
4. Diff against the CSS class set.

That produces evidence. A regex cannot, and deleting on a regex risks removing a
state class that only appears after a click — which no automated test here would
catch, because the visual result is a silently unstyled element.

## Not deleted

No CSS rule was removed. This is a recorded finding, not a cleanup.
