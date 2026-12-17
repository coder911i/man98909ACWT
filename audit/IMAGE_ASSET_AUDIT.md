# IMAGE ASSET AUDIT

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT (commit `ca8a726`)
Live site: https://man98909acwt.vercel.app/

---

## 1. Image Inventory (source-derived)

| Location | Count | Type | Notes |
|---|---|---|---|
| `frontend/src/assets/images/` | ~20+ | Logo, product images | Logo-New.png referenced in Header/Footer |
| `frontend/src/assets/icons/` | several | Icon files | |
| `frontend/src/assets/products/` | product images | Product photos | |
| `frontend/src/components/Header/MenuData.js` | ~100+ | External URLs | ALL `https://i.pinimg.com/...` (Pinterest hotlinks) |
| `frontend/public/` | favicon.png, favicon.ico, logo192.png, logo512.png | Brand assets | |
| `frontend/public/sitemap.xml` | references og/homepage-banner.jpg | OG image | `https://astrologicalsolutions.in/og/homepage-banner.jpg` |
| `backend/uploads/` | bundled uploads | Committed uploads folder | `.gitignore` excludes `uploads/` — not committed to git |
| `frontend/src/pages/Home/Home.js` | OG image | `https://astrologicalsolutions.in/og/homepage-banner.jpg` | External OG image |

Total image files in repo: ~775 (381 WebP + 375 PNG + 12 JPG + 7 SVG + 1 ICO) per file count.

---

## 2. Image Defects

| ID | Defect | Severity | Evidence |
|---|---|---|---|
| IMG-001 | **Pinterest hotlinked category images** — every mega-menu category icon and item image uses `https://i.pinimg.com/...` | P2 | `MenuData.js:22-817` — Rudrakshas, Shivling, Shankh, Shaligram, Gemstones, Crystals, Vastu, Pooja, Perfumes, Tulsi, Shop By Concern, Shop By Astrology, Shop By Birth Number, Product On Demand |
| IMG-002 | **Missing product placeholder** — `getImageUrl` returns `/placeholder-product.jpg` which does not exist in `public/` | P2 | `ProductDetails.js:83`; `public/` listing contains no `placeholder-product.jpg` |
| IMG-003 | **Home: `/placeholder.png` fallback** for images without URL | P3 | `Home.js:74` — `if (!url) return "/placeholder.png"`; file not in `public/` |
| IMG-004 | **No alt text audit possible** — alt attributes present on some (`alt={item.name}`, `alt={productTitle}`) but external Pinterest images have no meaningful alt | P3 | `Home.js:259`, `ProductDetails.js:786` |
| IMG-005 | **OG image external** — `https://astrologicalsolutions.in/og/homepage-banner.jpg` referenced but not in repo | P3 | `Home.js:137`, `public/sitemap.xml` |
| IMG-006 | **WhatsApp float button uses Cloudinary image** — `https://res.cloudinary.com/dbb2hkjri/image/upload/v1793266238/chat-bead_jdckha.png` with `alt=""` | P3 | `Footer.js:322` |
| IMG-007 | **No image optimization/lazy-loading standard** — some images use `loading="lazy"` (Checkout addons, line 639) but product gallery images do not | P3 | `Checkout.js:639` vs `ProductDetails.js:784` |
| IMG-008 | **Uncompressed / unoptimized images not verifiable** — 775 image files; compression status not inspectable without binaries | Unverified | File count only |

---

## 3. Per-Category Image Recommendations

| Category | Current | Recommended visual | Orientation | Aspect | Type |
|---|---|---|---|---|---|
| Rudrakshas | Pinterest thumbnails | Macro rudraksha bead close-ups, natural light, dark background | Square | 1:1 | Real product photograph |
| Shivling | Pinterest thumbnails | Stone texture, temple setting, soft side-lighting | Square/4:5 | 4:5 | Real product photograph |
| Gemstones | Pinterest thumbnails | Faceted macro on black velvet, colour-accurate | Square | 1:1 | Real product photograph |
| Crystals | Pinterest thumbnails | Crystal clusters, natural light, lifestyle | 4:5 | 4:5 | Lifestyle photograph |
| Shankh (conch) | Pinterest thumbnails | Shell macro, coastal/white background | Square | 1:1 | Real product photograph |
| Shaligram | Pinterest thumbnails | Fossil stone, close-up, neutral background | Square | 1:1 | Real product photograph |
| Vastu | Pinterest thumbnails | Yantra/pyramid lifestyle, home setting | 4:5 | 4:5 | Lifestyle photograph |
| Pooja | Pinterest thumbnails | Puja thali, diyas, incense, warm lighting | 4:5 | 4:5 | Lifestyle photograph |
| Tulsi | Pinterest thumbnails | Tulsi mala, wooden beads, natural | Square | 1:1 | Real product photograph |
| Perfumes | Pinterest thumbnails | Bottle shots, fragrance imagery, minimal | 4:5 | 4:5 | Product photograph |
| Shop By Astrology | Cloudinary zodiac PNGs | Zodiac illustrations, consistent style | Square | 1:1 | Illustration |
| Shop By Birth Number | Cloudinary number PNGs | Number graphics, consistent style | Square | 1:1 | Illustration |
| Product On Demand | Pinterest thumbnails | Custom work examples, lifestyle | 4:5 | 4:5 | Lifestyle photograph |

---

## 4. AI Image Generation Prompts (for major missing assets)

**Homepage hero banner:**
> "Cinematic luxury astrology hero banner, deep ocean blue and midnight navy background, floating glowing rudraksha beads and raw gemstones, soft volumetric gold light rays, subtle celestial constellations, premium spiritual aesthetic, 8k, photorealistic, shallow depth of field, aspect 16:9"

**Rudraksha category hero:**
> "Macro photograph of 5-mukhi rudraksha beads on dark charcoal velvet, soft natural side lighting, shallow depth of field, premium spiritual product photography, 8k, aspect 1:1"

**Gemstone category hero:**
> "Faceted emerald and ruby gemstones on black velvet, dramatic studio lighting, colour-accurate, luxury jewellery photography, macro, 8k, aspect 1:1"

**OG / social image:**
> "Luxury astrology brand social card, deep navy background, gold rudraksha and gemstone arrangement, elegant serif typography space, premium, 8k, aspect 1.91:1"

---

## 5. What Should NOT Be Done (per audit restrictions)

No images were generated, downloaded, replaced, or deleted during this audit. All image recommendations are for the implementing agent.
