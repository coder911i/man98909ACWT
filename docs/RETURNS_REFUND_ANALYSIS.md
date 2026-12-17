> ## ⚠️ CORRECTION (see `docs/WEBSITE_POLICY_AUDIT.md`)
>
> This document was written before the website policy audit and its central claim
> was **wrong**. It said the return rules "exist nowhere". They exist — on the
> published website (`frontend/src/pages/Refund-Policy/refund-Policy.js`), not in
> the PRD, which is why the PRD scan missed them.
>
> **Now sourced and implementable:**
> - return/refund window: **7 days**
> - prepaid refunds: **5–7 working days**; other approved refunds: **10–12 working days**
> - cancellation before dispatch: **free of charge**
> - refund method: **original payment method**
>
> **Still genuinely missing:** which specific gemstone products are
> non-returnable (R-3), who pays return pickup (R-5), named customer-facing
> refund stages (R-7).
>
> Everything below is kept for the record of what the PRD alone specified.

---

# RETURNS / REFUND — PRD REVIEW

**Status:** analysis only. No code written, because the PRD defines the *shape* of the workflow but none of the *rules* that make it executable.

---

## 1. What the PRD actually says

| PRD reference | Requirement | Specificity |
|---|---|---|
| Section 08, "Return, Replacement, Cancellation Requests" (P2) | "Request with reason and photos; admin approval workflow; **policy windows enforced**" | shape only — no window length given |
| Section 08, "Refund Status" (P2) | "Visible refund stage and expected timeline" | shape only — no stages or timelines listed |
| Section 09, "Returns and replacement" (P2) | "Request intake, approval, reverse pickup where supported, replacement order or refund, stock handling" | shape only |
| Section 09, "Cancellation" (P2) | "Customer and admin cancellation with **refund rules**; stock restoration" | references rules that are never written |
| Section 07, "Refund management" | "Full and partial refunds from admin to original method; refund status visible to customer; **stock restored per rules**" | again references unwritten rules |
| Section 04 (account) | "Returns, cancellations, reviews, consultation history" | navigation only |

**Conclusion: the workflow is specified, the policy is not.** Every clause that would decide an outcome points at "rules" the document never defines.

## 2. What cannot be built without inventing

| # | Missing rule | Why I will not guess |
|---|---|---|
| **R-1** | **Return window** — how many days after delivery a return is accepted | 7 / 15 / 30 days are all common; picking one silently sets a customer-facing legal promise |
| **R-2** | **Refund timeline** — how long the customer is told to expect | it is a promise to the customer and a liability; the PRD asks for it to be "visible" but never states it |
| **R-3** | **Non-returnable categories** | Rudraksha and gemstones are often treated as non-returnable for purity reasons, but the PRD never says so — guessing either way is wrong |
| **R-4** | **Restocking / handling fee** | a money rule; never stated |
| **R-5** | **Who pays reverse pickup** | a money rule; "where supported" is the only guidance |
| **R-6** | **Partial refund rules** — what fraction, on what basis | the PRD allows partial refunds but gives no basis |
| **R-7** | **Refund stages** — the enum the customer sees | "refund stage" is required but undefined; inventing `requested → approved → picked → refunded` is a guess at the customer-facing vocabulary |
| **R-8** | **Cancellation window vs return window** — same or different | both exist in the PRD, neither is bounded |

## 3. What can be built safely once R-1..R-8 are answered

The scaffolding needs no invention — only the parameters do:

```
ReturnRequest   id, orderId, orderItemId, reason, photos[], status, createdAt
                requestedBy(customer), decidedBy(admin), decidedAt, note
Refund          id, orderId, amount, method, status, reference, createdAt
StockMovement   +1 on approved return (reuses the inventory path from AD-08)
```

- **Policy windows** read from settings, not hard-coded — the PRD's "policy windows enforced" then becomes a settings value, not a code constant.
- **Refund stages** become a configurable enum so the wording can change without a migration.
- Stock restoration reuses `inventory.adjust`, which already writes an audit row (AD-11).

## 4. What exists today

| Piece | State |
|---|---|
| Order status enum | has `cancelled`; no return states |
| Admin order panel | can view and change order status |
| Inventory | bulk stock adjust with audit — reusable for restock |
| Payments | PayU integration present; **no refund API call exists** |
| Refund records | none |

So today a return is handled entirely outside the system.

## 5. Decisions needed (product owner)

1. **R-1** Return window in days, counted from delivery or from shipping?
2. **R-2** Refund timeline shown to the customer (e.g. "5–7 working days")?
3. **R-3** Which categories are non-returnable, if any?
4. **R-4 / R-5** Any fee, and who pays reverse pickup?
5. **R-6** Is a partial refund ever automatic, or always a manual admin amount?
6. **R-7** The exact stage names the customer should see.
7. **R-8** Cancellation window, and whether it differs from the return window.

Until 1–7 are answered, implementing this would mean writing a refund policy on the client's behalf — which is a financial and legal statement, not an engineering choice.

**Meanwhile, unblocked work continues:** the returns *page* can be built as an information page (policy text supplied by the client), and the admin *view* of existing orders needs nothing new.
