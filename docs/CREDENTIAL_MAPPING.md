# Credential Mapping — Batch 0 & 1

## The blocking fact first

**The supplied credentials are unfilled template placeholders.** The brief states the
values were received from Manish, but every one arrives as a literal `{{NAME}}`
token:

```
Merchant Key:  {{PAYU_MERCHANT_KEY}}
Merchant Salt: {{PAYU_SALT}}
Auth Key:      {{MSG91_AUTH_KEY}}
...
```

No real value was supplied for any integration. This is not a formatting complaint —
it decides what can and cannot be done:

| Task | Possible without real values? |
|---|---|
| Map each credential to its env var and code location | **Yes** — done below |
| Add missing env var declarations | **Yes** |
| Validate at startup and report what is missing | **Yes** — already implemented |
| Verify a PayU sandbox payment | **No** |
| Verify a Shiprocket shipment | **No** |
| Send a real OTP or WhatsApp message | **No** |
| Connect to the database, run migrations | **No** |

The brief's own rule applies: *"If a credential is missing, do not fabricate one."*
Nothing here is invented, and no placeholder has been written into a `.env` file or
committed.

## Mapping: supplied name -> code reality

### PayU — 4 of 6 map directly

| Supplied | Env var in code | Status |
|---|---|---|
| `PAYU_MERCHANT_KEY` | `PAYU_MERCHANT_KEY` | direct |
| `PAYU_SALT` | **`PAYU_MERCHANT_SALT`** | same value, different name |
| `PAYU_ENVIRONMENT` | **`PAYU_MODE`** | same meaning, different name |
| `PAYU_ADDITIONAL_CONFIGURATION` | `PAYU_SURL`, `PAYU_FURL` | success/failure URLs |

Implementation: `backend/src/services/payu.service.js` — hash generation, response
hash verification, `PAYU_MODE` selects test vs live. Salt is server-side only and
never reaches the frontend.

### Shiprocket — 3 of 4 map directly

| Supplied | Env var in code | Status |
|---|---|---|
| `SHIPROCKET_EMAIL` | `SHIPROCKET_EMAIL` | direct |
| `SHIPROCKET_PASSWORD` | `SHIPROCKET_PASSWORD` | direct |
| `SHIPROCKET_ADDITIONAL_CONFIGURATION` | `SHIPROCKET_PICKUP_LOCATION`, `SHIPROCKET_PICKUP_POSTCODE`, weight/dimension defaults, `SHIPROCKET_WEBHOOK_SECRET` | direct |
| `SHIPROCKET_ENVIRONMENT` | — | **not used.** Shiprocket has a single API base (`apiv2.shiprocket.in`); there is no separate sandbox host, so there is nothing to switch |

Implementation: `backend/src/services/shiprocket.service.js` — token cache with expiry,
serviceability, live freight, shipment creation, AWB, tracking, reverse pickup.

### MSG91 — 2 of 4 needed

| Supplied | Env var in code | Status |
|---|---|---|
| `MSG91_AUTH_KEY` | `MSG91_AUTH_KEY` | direct |
| `MSG91_DLT_TEMPLATE_ID` | **`MSG91_OTP_TEMPLATE_ID`** | same value, different name |
| `MSG91_SENDER_ID` | — | **not required.** The v5 OTP endpoint takes `template_id`, `mobile` and `otp`; the sender is bound to the DLT template itself |
| `MSG91_ADDITIONAL_CONFIGURATION` | `SMS_DRIVER` | `msg91` for live, `console` for local |

Implementation: `backend/src/services/sms.service.js`.

### WhatsApp — 2 of 3 needed

| Supplied | Env var in code | Status |
|---|---|---|
| `WHATSAPP_API_KEY` | **`WHATSAPP_ACCESS_TOKEN`** | same value, different name |
| `WHATSAPP_PHONE_NUMBER_ID` | `WHATSAPP_PHONE_NUMBER_ID` | direct |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | — | **not required.** The Cloud API `/messages` endpoint addresses the phone number ID; the business account ID is only used for account-level management APIs this project does not call |
| `WHATSAPP_ADDITIONAL_CONFIGURATION` | `WHATSAPP_API_VERSION`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, four template names | direct |

Implementation: `backend/src/services/messaging.service.js` plus the signed webhook in
`whatsappWebhook.controller.js`.

### Google OAuth — the secret is not used by this architecture

| Supplied | Env var in code | Status |
|---|---|---|
| `GOOGLE_CLIENT_ID` | `GOOGLE_CLIENT_ID` (backend) + `REACT_APP_GOOGLE_CLIENT_ID` (frontend) | direct |
| `GOOGLE_CLIENT_SECRET` | — | **not required.** Sign-in uses Google Identity Services: the browser receives an ID token and the backend verifies it with `google-auth-library`'s `OAuth2Client.verifyIdToken` against the client ID. No secret is involved in that flow |
| `GOOGLE_CALLBACK_URL` | — | **not required.** There is no redirect-based OAuth code exchange, so there is no callback to register |

Implementation: `backend/src/services/googleAuth.service.js`.

### Database and SMTP

| Supplied | Env var in code | Status |
|---|---|---|
| `DATABASE_URL` | `DATABASE_URL` | direct; required at boot |
| SMTP | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM` | present |

## Summary

| Category | Count |
|---|---|
| Credentials that map directly | 9 |
| Supplied under a different name than the code uses | 4 |
| Supplied but not used by this architecture | 4 |
| Genuinely missing from the code | **0** |

**No integration is missing an environment variable.** Every integration point the
brief lists already has a declared, validated variable in `backend/src/config/env.js`,
and six are enforced at startup.

The four unused ones are not defects. Registering a secret the code never reads would
be worse than leaving it out: it creates the impression of a completed integration
while changing nothing.

## What is required to finish Batch 2

Real values for these, set in the deployment environment (never committed):

```
PAYU_MERCHANT_KEY=      PAYU_MERCHANT_SALT=     PAYU_MODE=test
PAYU_SURL=              PAYU_FURL=
SHIPROCKET_EMAIL=       SHIPROCKET_PASSWORD=
SHIPROCKET_PICKUP_LOCATION=   SHIPROCKET_PICKUP_POSTCODE=
MSG91_AUTH_KEY=         MSG91_OTP_TEMPLATE_ID=  SMS_DRIVER=msg91
WHATSAPP_ACCESS_TOKEN=  WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_VERIFY_TOKEN=  WHATSAPP_APP_SECRET=
GOOGLE_CLIENT_ID=       REACT_APP_GOOGLE_CLIENT_ID=
DATABASE_URL=
SMTP_HOST=  SMTP_PORT=  SMTP_USER=  SMTP_PASS=  SMTP_FROM=
```

With those, Batch 2 becomes a verification exercise rather than an implementation one,
because the code paths already exist and are tested against mocks.
