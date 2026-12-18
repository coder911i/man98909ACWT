# Changed Files: working tree vs `main` (bbe41b2)

Branch: `main`. Nothing is committed or untracked yet. All changes below are uncommitted edits.

## Important
- **Cluezer AI and Live Quiz are NOT in this diff.** No file in `src/` mentions them, and there are no new or untracked files. Those changes are either in the backend repo, on another branch, or not yet saved here.
- **`src/config.js` points to localhost.** Switch it back to the production URL before deploying.

## 1. Website colour theme (Navy / Aqua / Gold / Ivory)
Palette tokens are added in `src/index.css` (`--c-navy`, `--c-aqua`, `--c-gold`, `--c-ivory`, etc.). All other CSS files are recoloured to use them (about 2,000 lines, mostly one-for-one colour swaps).

| Area | Files |
|---|---|
| Global | `src/index.css` (+39 lines of tokens) |
| Header / Footer | `Header/Header.css`, `Header/MegaMenu.css`, `Header/SearchBar.css`, `Footer/Footer.css` |
| Components | `CategorySearch`, `CrystalsSection`, `GemstonesSection`, `Loader`, `Reviews`, `RudrakshaSection/RudrakshaSection.css`, `RudrakshaSection/RudrakshaVideos.css` |
| Home | `pages/Home/Home.css` (largest change), `pages/Home/SacredCommunity.css` |
| Shop | `ShopCategoryPage.css`, `CategoryProducts.css`, `SearchResults.css` |
| Checkout flow | `Checkout.css`, `Address.css`, `OrderConfirmation.css`, `Login.css` |
| Content pages | `About.css`, `Blog.css`, `Contact.css`, `Faq.css`, `Refund.css`, `Shipping-Policy.css` |
| Vaidik Vidhya | `VaidikVidhya.css`, `CourseDetail.css` |
| Admin | `AdminDashboard.css`, `AdminLogin.css` |
| Browser theme | `public/index.html` (theme-color `#071A2F`), `public/manifest.json` (theme `#071A2F`, background `#FAF7EE`) |

Status colours (red, green, blue, amber for errors, success and order status) were left unchanged on purpose.

## 2. Config and dependencies
| File | Change |
|---|---|
| `src/config.js` | `BASE_URL` switched from the production API to `http://localhost:5000/api/v1` (**dev only**) |
| `package.json` | Added `devDependencies.typescript ~5.4.5`; blank lines removed |
| `package-lock.json` | Regenerated for the TypeScript addition |
| `debug.log` | +4 lines (log noise; should not be committed) |

## Suggested commit split
1. `style: apply navy/aqua/gold/ivory theme` (all CSS, `public/*`)
2. `chore: add typescript devDependency` (`package.json`, `package-lock.json`)
3. Leave out `src/config.js` and `debug.log`.
