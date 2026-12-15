# BLOCKERS AND CREDENTIALS — AstroLogical Solutions

**Rule:** names are recorded here; values never are. Secrets stay in Hostinger hPanel.

---

## 1. Blockers

| ID | Blocker | Blocks | Owner | Unblock action |
|---|---|---|---|---|
| BL-01 | **hPanel access not available to engineering** | deployment, staging, env verification, DB inspection | owner | provide hPanel access, or answer the six questions in §3 |
| BL-02 | Frontend document root path unknown | any frontend deploy | owner | hPanel → File Manager |
| BL-03 | Backend app directory + Node version unknown | any backend deploy | owner | hPanel → Node.js |
| BL-04 | Hostinger Git deployment availability unknown | automated deploys | owner | hPanel → Advanced → Git |
| BL-05 | SSH availability unknown | scripted deploys, log access | owner | hPanel |
| BL-06 | No staging environment | safe verification of every task | owner | subdomain + separate DB |
| BL-07 | No backup/rollback proven | any production change | owner | take a dump + folder copy once |
| BL-08 | `GOOGLE_CLIENT_ID` / `REACT_APP_GOOGLE_CLIENT_ID` missing | Google sign-in end to end | owner | Google Cloud console → OAuth Web client |
| BL-09 | `REACT_APP_GA4_ID` missing | GA4 measurement, all PRD KPIs | owner | GA4 property |
| BL-10 | WhatsApp Business API absent | chatbot (PRD N-02) | owner | provider + number |
| BL-11 | PayU refund API not wired | automatic refunds | engineering + owner | confirm refund credentials and rules |
| BL-12 | Production build unverified (sandbox memory) | release confidence | engineering | run `npm run build` on the owner's machine |

---

## 2. Credential inventory (names only)

| Group | Variables | Where they live |
|---|---|---|
| Runtime | `PORT`, `NODE_ENV` | hPanel env |
| Database | `DATABASE_URL` | hPanel env |
| Auth | `JWT_SECRET`, `JWT_ACCESS_EXPIRATION`, `JWT_REFRESH_EXPIRATION`, `COOKIE_DOMAIN` | hPanel env |
| Frontend origin | `FRONTEND_URL` | hPanel env |
| PayU | `PAYU_MODE`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_CLIENT_ID`, `PAYU_CLIENT_SECRET`, `PAYU_SURL`, `PAYU_FURL` | hPanel env |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_EMAIL` | hPanel env |
| Shiprocket | `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION`, `SHIPROCKET_PICKUP_POSTCODE`, `SHIPROCKET_DEFAULT_WEIGHT_KG`, `SHIPROCKET_DEFAULT_LENGTH_CM`, webhook secret | hPanel env |
| Storage | `UPLOADS_DIR`, `CDN_URL` | hPanel env |
| Frontend build | `REACT_APP_GOOGLE_CLIENT_ID`, `REACT_APP_GA4_ID` | Vercel-style build env — **must be set before `npm run build`**, values are baked into the bundle |

**Important:** `REACT_APP_*` values are compiled into the JavaScript bundle. They are public by nature — never put a secret in one.

---

## 3. Six questions that unblock Phase 1

1. Is **Git deployment** enabled in hPanel for this hosting plan?
2. Is **SSH** access available?
3. What is the frontend **document root** path?
4. What is the backend **application directory** and selected **Node.js version**?
5. Is there a **staging subdomain** available (or can one be created)?
6. Can a **database dump** and a **folder copy** be taken before the first deploy?

Answers to these six turn BL-01 to BL-07 into a concrete deployment procedure.

---

## 4. Security notes

| Item | State |
|---|---|
| `frontend/.env` tracked in git | keys are public — rotate, then untrack |
| JWT secret validation | enforced at boot (min 32 chars, rejects defaults) |
| Refresh tokens | stored as SHA-256 hashes, rotated on use |
| OTP codes | stored hashed |
| Admin routes | server-side role check on every privileged endpoint |
| Uploads | type sniffed by header, size capped, temp files cleaned before response |
