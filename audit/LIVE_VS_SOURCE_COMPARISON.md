# LIVE VS SOURCE COMPARISON

**Astrological Solutions — Forensic QA Audit**
Live site: https://man98909acwt.vercel.app/
Source: commit `ca8a726` (main)
Comparison method: static fetch of live home, /about, /contact vs source inspection

---

## 1. Confirmed Differences

| Aspect | Source declares | Live site shows | Difference? |
|---|---|---|---|
| Body font | Mulish (Google Fonts) | Inter | YES |
| Heading font | Cormorant Garamond (Google Fonts) | Inter | YES |
| Page title | Dynamic per route | Not determinable (shell) | Unverifiable |
| Route content | 38 client-side routes | Empty `<div id="root"></div>` on all routes | YES (shell) |
| OG image | `https://astrologicalsolutions.in/og/homepage-banner.jpg` | Not determinable | Unverifiable |
| Favicon | favicon.ico/png | Not determinable | Unverifiable |

**Key finding:** Live build is a different build than the inspected source — font stack entirely replaced (Inter everywhere vs Cormorant Garamond + Mulish in source). This suggests the live Vercel deployment was built from a different commit/branch or has env-driven font overrides.

---

## 2. Confirmed Matches

| Aspect | Source | Live | Match? |
|---|---|---|---|
| SPA architecture | CRA React app | Empty root div (React mount point) | YES |
| No server-rendered content | CSR only | Shell returns no HTML content | YES |
| External font loading | Google Fonts preconnects | Inter loads from fonts.googleapis.com | Partial |

---

## 3. Unverifiable (SPA shell blocks static inspection)

- All route-specific content (Home hero, category pages, product details, checkout, account)
- Component-level rendering (Header, Footer, CartDrawer, ProductDetails)
- Image rendering (Pinterest vs local, placeholder behaviour)
- Interactive behaviour (cart add, checkout, PayU postback)
- Meta tags per route, canonical URLs, structured data
- Mobile responsiveness, touch targets
- Accessibility rendering (focus rings, ARIA announcements)

**Reason:** `https://man98909acwt.vercel.app/` returns an empty `<div id="root"></div>` for every route — content is client-rendered and not present in the static HTML. webfetch cannot execute JavaScript.

---

## 4. Live vs Source Findings Register

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| LVS-001 | P2 | Live font stack (Inter) differs from source (Cormorant Garamond + Mulish) | webfetch live vs `index.html`/`index.css` |
| LVS-002 | P2 | Live site is SPA shell — no route content statically accessible | webfetch home/about/contact |
| LVS-003 | P3 | Cannot confirm live routes match source 38 routes | SPA shell |
| LVS-004 | P3 | Cannot confirm live build corresponds to commit `ca8a726` | Font mismatch suggests different build |

**No destructive or interactive testing performed against live site.**
