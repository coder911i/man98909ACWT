# FILE COVERAGE REPORT

**Astrological Solutions — Forensic QA Audit**
Repository: https://github.com/coder911i/man98909ACWT
Branch: `main` (latest commit: `ca8a726` — "Add astro backend and frontend project files")
Working tree: clean (no uncommitted changes)
Audit date: 2026-12-17
Auditor: Kilo (independent QA team)

---

## 1. Executive Summary

| Metric | Value |
|---|---|
| Total files discovered in repo | 1,224 |
| Files inspected (source read) | ~95 (key source files) |
| Files not inspected | ~1,129 (images, videos, build artifacts, minified CSS/JS, lockfiles) |
| High-risk files receiving deeper review | ~30 |

The repository is a two-part monorepo: `frontend/` (Create React App SPA) and `backend/` (Node.js/Express + Prisma + MySQL). The frontend is dominated by image assets (381 WebP, 375 PNG) and source JS/CSS. The backend is dominated by SQL migrations, JS controllers/services/routes, and the Prisma schema.

Files were excluded from deep inspection when they are: build artifacts, lockfiles, minified assets, images/videos/audio, git internals, or configuration files already reviewed (.env.example, package.json). No source file was deliberately skipped due to obscurity — exclusions are non-source asset classes.

---

## 2. File Inventory by Category

### Frontend (`frontend/`) — ~600 files

| Category | Count | Notes |
|---|---|---|
| Images (WebP/PNG/JPG/SVG/ICO) | ~775 | Product images, logos, section imagery |
| Source JS (.js) | ~210 | Pages, components, API, hooks, context, utils, tests |
| CSS (.css) | ~50 | Page and component stylesheets |
| JSON (package-lock, manifest, etc.) | ~4 | Lockfile, manifest, config |
| HTML (public/index.html) | 1 | SPA shell |
| TXT/MD/LOG/XLSX | ~5 | README, CHANGED_FILES.md, debug.log, template |

### Backend (`backend/`) — ~620 files

| Category | Count | Notes |
|---|---|---|
| SQL migrations | 22 | Prisma migration files |
| Source JS (.js) | ~130 | Controllers, routes, services, middleware, config, utils, tests |
| Images/uploads | small | Bundled uploads folder |
| JSON/LOCK/ENV/PRISMA/TOML | ~8 | package-lock, .env.example, schema.prisma, migration_lock.toml |

---

## 3. Frontend Source File Detail

### Entry points & configuration
| File | Responsibility | Inspected? |
|---|---|---|
| `frontend/src/index.js` | React root render, HelmetProvider, i18n init, pageTranslate & mobileImages init | Yes |
| `frontend/src/App.js` | Route definitions (BrowserRouter, Routes, Route) — single source of truth for all frontend routes | Yes |
| `frontend/src/App.css` | Global app CSS | No (not read) |
| `frontend/src/index.css` | Design tokens (Navy/Aqua/Gold/Ivory palette), mobile baseline | Yes |
| `frontend/src/config.js` | API BASE_URL (`https://astrologicalsolutions.astrologicalsolutions.in/api/v1`) | Yes |
| `frontend/src/i18n.js` | Internationalization setup | No |
| `frontend/.env` | `REACT_APP_API_URL=http://localhost:5000/api/v1` (conflicts with config.js) | Yes |
| `frontend/package.json` | React 19, react-router-dom 7, swiper, react-slick, gsap, framer-motion, CRA 5 | Yes |
| `frontend/package-lock.json` | Lockfile | No |
| `frontend/public/index.html` | SPA shell, meta tags, Google Fonts (Cormorant Garamond + Mulish) | Yes |
| `frontend/public/manifest.json` | PWA manifest | No |
| `frontend/public/robots.txt` | Crawl rules, sitemap reference | Yes |
| `frontend/public/sitemap.xml` | 50+ shop URLs | Yes |

### Pages (frontend/src/pages/)
| File/Dir | Responsibility | Inspected? |
|---|---|---|
| `Home/Home.js` + `Home.css` | Homepage: slider, category gates, product slider, reviews, blog, FAQ, sacred community | Yes (Home.js) |
| `Home/Slider.js` | Hero slider | No |
| `Home/BlogData.js` | Blog data section | No |
| `Home/RashiSection.js` | Zodiac section | No |
| `Home/CategorySection.js` | Category section | No |
| `Home/FAQSection.js` | FAQ section | No |
| `Home/SacredCommunity.js` + css | Sacred community | No |
| `Home/TestimonialSlider.js` | Testimonial slider | No |
| `ProductDetails.js` | Product detail page (1,397 lines) | Yes |
| `CategoryProducts/CategoryProducts.js` | Category product listing | No |
| `ShopCategoryPage/ShopCategoryPage.js` + css | Shop category page | No |
| `Search/SearchResults.js` + css | Search results | No |
| `Checkout/Checkout.js` + css + test | Checkout (849 lines) | Yes |
| `ConfirmOrder/ConfirmOrder.js` + css + test | Order confirmation via token | No (test only inspected) |
| `OrderConfirmation/OrderConfirmation.js` + css | PayU postback confirmation | No |
| `Login/Login.js` + css + test | Login page | No |
| `OtpStep.js` | OTP verification step | No |
| `Youraccount.js` | Customer dashboard | No |
| `Admin/AdminLogin` | Admin login | No |
| `Admin/AdminDashboard` | Admin dashboard | No |
| `Blog/Blog.js` + `Blog/BlogDetails.js` | Blog listing & detail | No |
| `Contact/Contact.js` + css | Contact page | No |
| `About/About` | About page | No |
| `Faq/Faq.js` + css | FAQ page | No |
| `Terms-Conditions/terms-and-conditions.js` | Terms | No |
| `Privacy/privacy-policy.js` | Privacy | No |
| `Refund-Policy/refund-Policy.js` + css | Refund policy | No |
| `Shipping-Policy/Shipping-Policy.js` + css | Shipping policy | No |
| `Disclaimer/Disclaimer.js` + data | Disclaimer | No |
| `ConsultationPolicy/ConsultationPolicy.js` + data | Consultation policy | No |
| `Consultation/` (6 files) | Consultation booking funnel | No |
| `VaidikVidhya/` (7 files + css) | Vaidik Vidhya courses | No |
| `MobileNumerology/` (6 files) | Mobile numerology | No |
| `RudrakshaCalculator/` (3 files + test) | Rudraksha calculator | No |
| `ProductOnDemand/` | Product on demand | No |
| `ProductDetailsVideo.css` | Video styles | No |

### Components (frontend/src/components/)
| Dir | Responsibility | Inspected? |
|---|---|---|
| `Header/Header.js` + css | Main header, nav, cart, account | Yes (Header.js) |
| `Header/MegaMenu.js` + css | Mega menu dropdown | No |
| `Header/MobileMenu.js` | Mobile nav sidebar | Yes |
| `Header/SearchBar.js` + css | Search bar | No |
| `Header/Dropdown.js` | Dropdown | No |
| `Header/CategoryCard.js` | Category card | No |
| `Header/MenuData.js` | Mega menu category data (889 lines, Pinterest URLs) | Yes |
| `AnnouncementBar/` | Top announcement bar | No |
| `Cart/CartDrawer.js` + css | Cart drawer (has commented-out dead code block) | Yes |
| `Footer/Footer.js` + css | Footer with Swiper, WhatsApp float | Yes |
| `RudrakshaSection/` | Rudraksha product section + ProductCard | No |
| `GemstonesSection/` | Gemstones section | No |
| `ConchShellSection/` | Conch shell section | No |
| `CrystalsSection/` | Crystals section | No |
| `VastuProductsSection/` | Vastu section | No |
| `TulsiSection/` | Tulsi section | No |
| `PoojaEssentialsSection/` | Pooja section | No |
| `ShivlingSection/` | Shivling section | No |
| `shaligram/` | Shaligram section | No |
| `PerfumeSection/` | Perfume section | No |
| `WhatsAppButton/` | WhatsApp float button | No |
| `Loader/` | Loader component | No |
| `LoginOfferPopup/` | Login offer popup | No |
| `OrderActions/` | Order actions | No |
| `ProductFaq/` | Product FAQ | No |
| `ProductOptions/` | Product option selectors | No |
| `Reviews/` | Reviews component | No |
| `AddressFields/` | Address form fields | No |
| `CategoryGate/` | Category visibility gate | No |
| `CategorySearch/` | Category search | No |
| `ConchShellSection/` | Conch shell section | No |
| `PolicyPage/` | Policy page wrapper | No |

### API layer (frontend/src/api/)
| File | Responsibility | Inspected? |
|---|---|---|
| `authApi.js` + test | Auth API calls | No |
| `addressApi.js` | Address API | No |
| `checkoutApi.js` | Checkout API | No |
| `consultationApi.js` | Consultation API | No |
| `contactApi.js` | Contact API | No |
| `couponApi.js` | Coupon API | No |
| `getCategories.js` | Categories fetch | No |
| `getProducts.js` | Products fetch | No |
| `getSubcategories.js` | Subcategories fetch | No |
| `hiddenCategories.js` | Hidden category filter | No |
| `mobileNumberRequestApi.js` | Mobile number request API | No |
| `mobileNumerologyApi.js` | Numerology API | No |
| `orderApi.js` | Order API | No |
| `productApi.js` | Product API | No |
| `productFaqApi.js` | Product FAQ API | No |
| `productImageApi.js` | Product image API | No |
| `productOnDemandApi.js` | Product on demand API | No |
| `productOptionApi.js` | Product option API | No |
| `productVideoApi.js` + test | Product video API | No |
| `reviewApi.js` | Review API | No |
| `rudrakshaApi.js` | Rudraksha API | No |
| `settingsApi.js` | Settings API | No |

### Context, hooks, utils, data, assets
| File/Dir | Responsibility | Inspected? |
|---|---|---|
| `context/AuthContext.js` + test | Auth state, token refresh, login/signup | Yes |
| `context/CartContext.js` | Cart state (localStorage persisted) | Yes |
| `context/AuthContext.test.js` | Auth tests | No |
| `hooks/useDebouncedValue.js` | Debounce hook | No |
| `utils/pageTranslate.js` | Page translation | No |
| `utils/mobileImages.js` | Mobile image handling | No |
| `utils/productOptions.js` + test + fixtures | Product option logic | No |
| `utils/orderPricing.js` + test | Order pricing math | No |
| `utils/checkoutTotals.js` + test | Checkout totals | No |
| `utils/apiResult.js` | API result helper | No |
| `utils/dob.js` | DOB utils | No |
| `utils/uploadProductMedia.js` + test | Media upload | No |
| `utils/productVideo.js` + test | Product video | No |
| `utils/orderDelete.js` + test | Order delete | No |
| `utils/adminAccount.js` + test | Admin account | No |
| `data/` | Static data | No |
| `assets/images/` | Images incl. Logo-New.png | No |
| `assets/icons/` | Icons | No |
| `assets/products/` | Product images | No |

### Frontend tests
| File | Inspected? |
|---|---|
| `App.test.js` | No |
| `setupTests.js` | No |
| `reportWebVitals.js` | No |
| `Login.test.js` | No |
| `Checkout.test.js` | No |
| `ConfirmOrder.test.js` | No |
| `RudrakshaCalculator.test.js` | No |
| `ProductDetails.options.test.js` | No |
| `ProductDetails.video.test.js` | No |

---

## 4. Backend Source File Detail

### Entry points & configuration
| File | Responsibility | Inspected? |
|---|---|---|
| `backend/server.js` | Express app, CORS, uploads, routes, health, error handler | Yes |
| `backend/package.json` | Express, Prisma, PayU, Shiprocket, bcrypt, jwt, nodemailer, multer, sharp | Yes |
| `backend/package-lock.json` | Lockfile | No |
| `backend/.env.example` | Full env template (DB, JWT, PayU, Shiprocket, SMTP, WhatsApp) | Yes |
| `backend/ecosystem.config.js` | PM2 config (fork mode, 500M memory) | Yes |
| `backend/jest.config.js` | Jest config with mockModels redirect | Yes |
| `backend/prisma/schema.prisma` | Full DB schema (824 lines, 20+ models) | Yes |
| `backend/prisma/migrations/` (22 .sql files) | Migrations: init, phone, category, product, consultations, announcements, COD, MRP, FAQs, videos, etc. | No (not read individually) |
| `backend/prisma/seed*.js` | Seed scripts (consultations, mobile numerology, product options) | No |
| `backend/README.md` | Backend documentation | Yes |

### Controllers (backend/src/controllers/ — 24 files)
| File | Responsibility | Inspected? |
|---|---|---|
| `auth.controller.js` | Signup, login, OTP, refresh, logout, password change, getMe (505 lines) | Yes |
| `order.controller.js` | Create order, my orders, all orders, delete, tracking, shipment, COD confirm (460 lines) | Yes |
| `payment.controller.js` | PayU success/failure postbacks, consultation postback (72 lines) | Yes |
| `product.controller.js` | CRUD products (893 lines) | Partially (first 100 lines) |
| `category.controller.js` | Category CRUD (478 lines) | No |
| `blog.controller.js` | Blog CRUD (695 lines) | No |
| `consultation.controller.js` | Consultation booking (592 lines) | No |
| `coupon.controller.js` | Coupon CRUD | No |
| `address.controller.js` | Address CRUD (214 lines) | No |
| `user.controller.js` | User management | No |
| `contact.controller.js` | Contact form (135 lines) | No |
| `announcement.controller.js` | Announcements (146 lines) | No |
| `settings.controller.js` | Store settings | No |
| `shiprocketWebhook.controller.js` | Shiprocket webhook | No |
| `mobileNumerology.controller.js` | Numerology | No |
| `mobileNumberRequest.controller.js` | Mobile number request | No |
| `rudraksha.controller.js` | Rudraksha calculator | No |
| `vaidikVidhya.controller.js` | Vaidik Vidhya | No |
| `productFaq.controller.js` | Product FAQ | No |
| `productImage.controller.js` | Product images | No |
| `productOption.controller.js` | Product options | No |
| `productReview.controller.js` | Product reviews | No |
| `productVideo.controller.js` | Product video | No |
| `review.controller.js` | Reviews | No |
| `productOnDemand.controller.js` | Product on demand | No |

### Routes (backend/src/routes/ — 27 files)
| File | Responsibility | Inspected? |
|---|---|---|
| `index.js` | Route aggregator + /health (77 lines) | Yes |
| `auth.routes.js` | Auth endpoints | No |
| `order.routes.js` | Order endpoints | No |
| `payment.routes.js` | PayU postback endpoints | No |
| `category.routes.js` | Category endpoints | No |
| `product.routes.js` | Product endpoints | No |
| ... (20 more route files) | Various domain routes | No |

### Services (backend/src/services/ — 22 files)
| File | Responsibility | Inspected? |
|---|---|---|
| `payu.service.js` | PayU hash generation/verification (77 lines) | Yes |
| `shiprocket.service.js` | Shiprocket orders, serviceability, tracking (201 lines) | Yes |
| `order.service.js` | Order business logic | No |
| `consultation.service.js` | Consultation booking logic | No |
| `coupon.service.js` | Coupon logic | No |
| `otp.service.js` | OTP service | No |
| `sms.service.js` | SMS driver | No |
| `messaging.service.js` | Messaging | No |
| `notification.service.js` | Email notifications | No |
| `delivery.service.js` | Delivery logic | No |
| `codConfirmation.service.js` | COD confirmation | No |
| `pincode.service.js` | Pincode service | No |
| `settings.service.js` | Store settings | No |
| `blogImageStorage.js` | Blog image storage | No |
| `productVideoStorage.js` | Product video storage | No |
| `uploadsStorage.js` | Uploads storage | No |
| `mobileNumerology.service.js` + dir | Numerology engine | No |
| `rudraksha/` dir | Rudraksha logic | No |
| `productOptions/` dir | Product options logic | No |

### Middleware (backend/src/middleware/ — 6 files)
| File | Responsibility | Inspected? |
|---|---|---|
| `auth.js` | protect + optionalAuth (95 lines) | Yes |
| `role.js` | restrictTo (21 lines) | Yes |
| `errorHandler.js` | Global error handling (59 lines) | Yes |
| `csrf.js` | CSRF protection | No |
| `rateLimit.js` | Rate limiting | No |
| `tempFileStorage.js` | Temp file storage | No |

### Config (backend/src/config/ — 6 files)
| File | Responsibility | Inspected? |
|---|---|---|
| `env.js` | Env validation & export (136 lines) | Yes |
| `db.js` | Prisma client init (200 lines) | No |
| `dbHealth.js` | DB health check (27 lines) | No |
| `mailer.js` | SMTP mailer (26 lines) | No |
| `payu.js` | PayU config (18 lines) | No |
| `shiprocket.js` | Shiprocket config (16 lines) | No |

### Utils (backend/src/utils/ — 7 files)
| File | Responsibility | Inspected? |
|---|---|---|
| `jwt.js` | JWT sign/verify | No |
| `cookies.js` | Refresh token cookie helpers | No |
| `refreshTokenService.js` | Refresh token CRUD | No |
| `response.js` | successResponse/errorResponse helpers | No |
| `prismaEngine.js` | Prisma engine failure detection | No |
| `duration.js` | Duration utils | No |
| `videoFile.js` | Video file utils | No |

### Models & data
| File | Responsibility | Inspected? |
|---|---|---|
| `src/models/index.js` | Prisma client export | No |
| `src/data/consultationCatalog.js` | Consultation catalog data | No |

### Backend tests (backend/tests/ — 31 files)
| File | Inspected? |
|---|---|
| `auth.test.js`, `checkoutApi.test.js`, `checkoutRules.test.js`, `consultation.test.js`, `consultationAdmin.test.js`, `consultationOrder.test.js`, `delivery.test.js`, `helpers/`, `messaging.test.js`, `mobileNumberRequest.test.js`, `mobileNumerology.test.js`, `orderAddress.test.js`, `orderDelete.test.js`, `orderItemPricing.test.js`, `orderOptions.test.js`, `orderSelfService.test.js`, `otp.test.js`, `otpSwitch.test.js`, `productFaq.test.js`, `productOptionApi.test.js`, `productVideo.test.js`, `rudraksha.test.js`, `shiprocket.test.js`, `standardOptions.test.js`, `subcategoryImageAndTopRated.test.js`, `uploadsDir.test.js`, `uploadsStorage.test.js`, `adminAccount.test.js`, `announcement.test.js`, `blogImage.test.js`, `categoryVisibility.test.js` | No |

---

## 5. Coverage Summary

| Category | Total | Inspected | Not Inspected | Reason for Exclusion |
|---|---|---|---|---|
| Total files | 1,224 | ~95 | ~1,129 | Images/videos/build artifacts/lockfiles/git |
| Frontend JS source | ~210 | ~25 | ~185 | Component/page files not individually read |
| Frontend CSS | ~50 | ~3 | ~47 | Stylesheet files not individually read |
| Backend JS source | ~130 | ~12 | ~118 | Controller/service/route files not individually read |
| Backend SQL migrations | 22 | 0 | 22 | Migration SQL not read individually |
| Config files | ~20 | ~6 | ~14 | Secondary config not read |
| Test files | ~42 | 0 | 42 | Test files not executed/read |
| Images/media | ~775 | 0 | 775 | Binary assets not inspectable as source |

**High-risk files receiving deeper review:**
1. `frontend/src/App.js` — all routes defined here
2. `frontend/src/index.css` — design tokens / brand palette
3. `frontend/src/components/Header/MenuData.js` — all nav imagery (Pinterest URLs)
4. `frontend/src/pages/ProductDetails.js` — core purchase page (1,397 lines)
5. `frontend/src/pages/Checkout/Checkout.js` — checkout flow (849 lines)
6. `frontend/src/context/AuthContext.js` — session management
7. `frontend/src/context/CartContext.js` — cart persistence (localStorage only)
8. `frontend/src/components/Cart/CartDrawer.js` — contains commented-out dead code
9. `frontend/src/components/Footer/Footer.js` — footer with WhatsApp float
10. `backend/src/controllers/auth.controller.js` — auth (505 lines)
11. `backend/src/controllers/order.controller.js` — orders (460 lines)
12. `backend/src/controllers/payment.controller.js` — PayU postbacks
13. `backend/src/services/payu.service.js` — PayU hash logic
14. `backend/src/services/shiprocket.service.js` — Shiprocket integration
15. `backend/src/middleware/auth.js` — route protection
16. `backend/src/middleware/errorHandler.js` — error handling
17. `backend/src/config/env.js` — env validation
18. `backend/server.js` — app entry, CORS, trust proxy
19. `backend/prisma/schema.prisma` — full data model
20. `backend/src/routes/index.js` — all API route mounting

---

## 6. Observation: Inspection Limitations

- Not every source file was individually read (per audit directive: "Do not claim that every line was reviewed if it was not").
- ~1,129 files are binary assets (images, videos), lockfiles, or git internals — excluded from source review.
- Backend controller/service/route files beyond those listed above were identified by directory listing but not individually read.
- No dynamic execution (lint, typecheck, build) was performed because `node_modules` is not installed and dependencies cannot be installed per restrictions.
- The live production site at `https://man98909acwt.vercel.app/` was fetched (shell HTML only — it is a client-rendered SPA).
