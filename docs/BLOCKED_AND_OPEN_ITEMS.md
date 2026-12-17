# BLOCKED & OPEN ITEMS

Items that need a decision or a fact from the business. Nothing here is a code
defect waiting on engineering time.

## 1. Business facts

| # | Item | Why it blocks | What is needed |
|---|---|---|---|
| B-1 | **Seller GSTIN** | Does not exist anywhere in the repository. A GSTIN carries a checksum and is issued by the GST Council — it cannot be derived or generated. | The actual GSTIN |
| B-2 | **Legal entity name** | The terms page says only "Astro Logical Solutions"; a GST invoice needs the registered legal name. | Registered name (Pvt Ltd / LLP / proprietorship) |
| B-3 | **Which WhatsApp number is correct** | The site publishes **two**: the footer used to hardcode `…739191`, the shared constant says `…519573`. The footer now reads the constant, but which one is real is unknown. | The correct number |
| B-4 | **Non-returnable gemstone list** | The refund policy says "certain gemstone products" are excluded but never names them. | The SKUs or categories |
| B-5 | **Return pickup charges** | The policy never says who pays for a return pickup. | The rule |
| B-6 | **Customer-facing refund stage names** | The PRD wants a visible "refund stage"; the policy gives timelines but no stage names. | The wording |

## 2. Credentials (see `FINAL_CREDENTIALS_AND_INTEGRATIONS.md`)

PayU, Shiprocket, Google Identity, SMTP, MSG91, WhatsApp Business API, GA4, MySQL.
Every integration adapter exists; none has been exercised against a real provider.

## 3. Environment limits

| # | Limit | Effect |
|---|---|---|
| E-1 | Production build and dev server both fail at `Compiler.newCompilation` (WebAssembly OOM) in the build container | **No browser or visual verification is possible here.** Every UI claim in these documents is code-and-test based, not eyeballed. |
| E-2 | No database reachable | The five pending migrations have never been executed. |

## 4. Deliberately not done

| # | Item | Reason |
|---|---|---|
| D-1 | Automated PayU refunds | No refund API call exists in the repository; refunds are recorded manually and the queue exists for that. Wiring the API is a code task once credentials arrive. |
| D-2 | Wallet / ledger | The PRD does not contain a wallet feature — the only mention is "supported wallets" as a payment method. |
| D-3 | Rudransh Calculator | The PRD does not contain it and specifies no formula. |
