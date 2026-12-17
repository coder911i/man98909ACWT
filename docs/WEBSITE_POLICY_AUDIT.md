# WEBSITE POLICY & GST AUDIT

**Method:** read-only inspection of the existing frontend pages, footer, checkout copy and backend configuration in this repository. No external source was used and no value was generated.

**Headline:** the published policies are far more complete than the PRD suggested — **most return/refund rules already exist on the site**. The one genuinely missing item is the **company's own GSTIN**, which appears nowhere.

---

## 1. Business identity

| Field | Value | Source | Status |
|---|---|---|---|
| Brand name | **Astro Logical Solutions** | `frontend/src/components/Footer/Footer.js`, `pages/Terms-Conditions/terms-and-conditions.js` | ✅ found, consistent |
| Registered office | **Shiva Aangan, Bachan Singh Colony, Lane No 9, Muzaffarnagar, Uttar Pradesh, 251001** | `pages/Terms-Conditions/terms-and-conditions.js` ("Registered Office: …") and `pages/Contact/Contact.js` ("Address") | ✅ found, **consistent across both sources** |
| Support email | **support@astrologicalsolutions.in** | `components/Footer/Footer.js` (contact block and copyright line), `pages/Contact/Contact.js` ("Mail Us") | ✅ found, consistent |
| Website | **https://astrologicalsolutions.in** | canonical/og:url tags across policy pages | ✅ found, consistent |
| **GSTIN** | **— not present anywhere —** | exhaustive search of `frontend/src`, `backend/src`, `backend/prisma` | ❌ **BLOCKED** |
| **Legal entity type** (Pvt Ltd / LLP / proprietorship) | **— not stated —** | terms page names only "Astro Logical Solutions" | ❌ **BLOCKED** |

### GSTIN evidence

The only GST string in the entire codebase is this line in `pages/Privacy/privacy-policy.js:120`:

> "Products ordered, order value, GSTIN (if you provide one …"

That is a **customer-supplied field for their own invoice** — it is not the seller's registration. There is no `GSTIN`, `gst_number`, `tax_id` column in `prisma/schema.prisma`, no settings key, and no constant anywhere.

**A GSTIN has a checksum and is issued by the GST Council. It cannot be derived, and generating one would be fabricating a tax registration — so none is used.** Anywhere the storefront needs to *display* a seller GSTIN is blocked until the client supplies it.

**Consequence:** the PDF invoice (`invoice.service.js`) can print a buyer GSTIN, but cannot print a seller GSTIN today. That is a real compliance gap, and it is blocked on one field.

---

## 2. Returns, refunds and cancellation — published rules

Source of truth: `frontend/src/pages/Refund-Policy/refund-Policy.js` (route `/refund-Policy`), which is live in the footer.

| Rule | Published value | Status |
|---|---|---|
| **Return/refund window** | **7 days** — "You may request a return, exchange, or refund within 7 days of [delivery]" | ✅ **exists** |
| **Prepaid refund timeline** | **5–7 working days** | ✅ exists |
| **Other approved refunds** | **10–12 working days** | ✅ exists |
| **Cancellation before dispatch** | **Free of charge**; request by phone/WhatsApp | ✅ exists |
| **Non-returnable categories** | "Certain gemstone products are not eligible for return or exchange unless they are received damaged or incorrectly supplied" | ⚠️ **exists but not enumerated** — the page names no specific SKUs or categories |
| **Refund method** | Refund is always to the **original payment method** | ✅ exists |
| **Condition for return** | Product must be unused/with original packaging, and the company may decline a claim otherwise | ✅ exists |
| **Pickup / shipping charges on return** | **not stated** | ❌ **missing** |
| **Partial refunds** | **not stated** on the customer-facing policy (the PRD mentions admin partial refunds) | ❌ **missing for customers** |
| **Customer-facing refund statuses** | PRD requires "visible refund stage and expected timeline"; the policy gives a timeline but **no named stages** | ⚠️ timeline only |

### Shipping

Source: `pages/Shipping-Policy/Shipping-Policy.js`

| Rule | Published value |
|---|---|
| Shipping cost | **Free shipping across India** |
| Dispatch | **Within 4 business days** of confirmation |
| Personalised items | take longer (stated qualitatively, no figure) |

---

## 3. Conflicts and gaps

| # | Finding | Severity |
|---|---|---|
| **P-1** | **Seller GSTIN does not exist** anywhere. The invoice cannot show it. | **High** — tax compliance |
| **P-2** | Legal entity type is never stated ("Astro Logical Solutions" only). A GST invoice legally needs the registered legal name. | High |
| **P-3** | "Certain gemstone products" are non-returnable but the policy never lists which. A customer cannot know if their product qualifies. | Medium |
| **P-4** | Return pickup charges are never mentioned — who pays is unclear. | Medium |
| **P-5** | No named refund stages, though the PRD asks for a visible stage. | Low |
| **P-6** | No separate cancellation page; cancellation lives inside the refund policy. Acceptable, but the footer has no direct link to it. | Low |

---

## 4. Correction to an earlier document

`docs/RETURNS_REFUND_ANALYSIS.md` (written before this audit) claimed the return rules "exist nowhere". **That was wrong.** They exist — on the published website, not in the PRD. That document is corrected to point here.

This matters for implementation: the **7-day window, 5–7/10–12 working-day timelines, free pre-dispatch cancellation and refund-to-original-method are now sourced rules** and can be implemented against `docs/WEBSITE_POLICY_AUDIT.md` as the reference, without inventing anything. Only P-3, P-4 and P-5 remain unanswerable.

---

## 5. What is now unblocked

| Item | Can proceed? |
|---|---|
| Return request flow with a **7-day** window | ✅ yes — sourced |
| Refund timeline display (5–7 / 10–12 working days) | ✅ yes — sourced |
| Free cancellation before dispatch | ✅ yes — sourced |
| Refund to original method (copy) | ✅ yes — sourced |
| Enumerating non-returnable products | ❌ needs P-3 |
| Return pickup charges | ❌ needs P-4 |
| Seller GSTIN on invoice / GST page | ❌ needs P-1 + P-2 |
