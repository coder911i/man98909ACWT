# AUDIT LOG — AD-11

**PRD reference:** section 13, "Security and Backup — Role-based access, secure admin login, audit log, scheduled backups" (P2). The PRD names the capability but specifies no fields, retention or UI — everything below is an engineering decision, not a PRD requirement.

**Code state:** implemented, tested, committed locally. **Migration not executed.**

---

## 1. What is recorded

Every row carries: actor id, actor email, action, entity type, entity id, timestamp, IP, user agent, and a small redacted metadata object.

| Action | Entity | Wired | Metadata kept |
|---|---|---|---|
| `inventory.adjust` | `product` | **yes** | count, per-product `{ productId, name, from, to }` |
| `orders.export` | `order` | **yes** | date window, row count, whether the 5000-row cap was hit |

### Defined but not yet wired (next pass)

These are real admin workflows in the codebase that should produce an audit row. Each is a one-line call to `recordAudit`, but wiring them was left out of this task to keep the change reviewable:

`product.create` · `product.update` · `product.delete` · `order.status` · `order.delete` · `coupon.create/update/delete` · `settings.update` · `announcement.*` · `user.role` · `consultation.update`

**Priority order when wiring:** destructive actions first (`*.delete`, `user.role`, `settings.update`), then money-touching (`order.status`, `coupon.*`).

---

## 2. What is never stored

| Rule | How |
|---|---|
| No passwords, tokens, secrets, API keys, cookies, OTPs, card data | any metadata key matching `pass\|token\|secret\|authorization\|cookie\|salt\|otp\|cvv\|card\|api[-_]?key\|credential` is replaced with `[redacted]` |
| No customer PII | the export records the window and the count, never the rows; customer names and emails never enter metadata |
| No unbounded payloads | depth capped at 4, arrays at 50, strings at 500 chars, whole metadata at 4000 bytes |

The redaction runs in the service, not at the call site, so a careless caller cannot leak a value by forgetting to strip it.

---

## 3. Integrity guarantees

| Guarantee | Mechanism |
|---|---|
| Server-side only | rows are written by controllers as a side effect of the action |
| Not editable through the API | the router exposes **GET only**; POST/PUT/PATCH/DELETE return 404 (tested) |
| Append-only schema | the model has no `updatedAt`, and no relation to `User` — deleting an account must not cascade-delete the record of what it did (tested) |
| Atomic with the change it describes | the inventory audit row is created **inside** the same `$transaction` as the stock update |
| Read access is admin-only | `protect` + `restrictTo('ADMIN')` |

### Failure behaviour

`recordAudit` never throws. If the write fails, the business action still succeeds and the caller gets `{ recorded: false, error }`.

- **Inventory:** the audit insert is part of the transaction, so a failed audit rolls the stock change back. No silent gap.
- **Export:** the audit is written after the CSV is built but before it is sent; a failure is swallowed and the download still works. **Known gap:** an export can therefore succeed without a record if the audit table is unavailable. Acceptable for a read-only action; would not be for a write.

### Concurrency

Two admins adjusting the same product produce two rows, each with its own `from → to`. The trail stays truthful even though the final value is last-write-wins (see the inventory task's known limitation).

---

## 4. Migration

**File:** `backend/prisma/migrations/20261216160000_add_audit_logs/migration.sql` — **created, not executed.**

```sql
CREATE TABLE audit_logs (
  id VARCHAR(191) PRIMARY KEY,
  actor_id VARCHAR(64) NULL,
  actor_email VARCHAR(190) NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id VARCHAR(64) NULL,
  metadata JSON NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX audit_logs_entity_type_entity_id_idx (entity_type, entity_id),
  INDEX audit_logs_actor_id_created_at_idx (actor_id, created_at),
  INDEX audit_logs_created_at_idx (created_at)
);
```

- **Additive only.** One new table, no existing table altered, no data touched.
- **No foreign key.** Deliberate: a FK with `ON DELETE CASCADE` would delete history when an admin account is removed; a FK with `RESTRICT` would block account deletion.
- **Deployment order:** apply the migration *before* deploying code that writes to it. The write paths fail soft, so an early deploy degrades to "no audit rows" rather than errors — but that is a silent gap, so migrate first.

### Rollback

```sql
DROP TABLE `audit_logs`;
```

Safe and complete: nothing references the table, and dropping it cannot break any other feature. **The rollback destroys the audit history** — export it first if the rows matter:

```sql
SELECT * FROM audit_logs INTO OUTFILE '/tmp/audit_logs_backup.csv'
  FIELDS TERMINATED BY ',' ENCLOSED BY '"' LINES TERMINATED BY '\n';
```

Or `mysqldump <db> audit_logs > audit_logs_backup.sql` before dropping.

---

## 5. Unresolved decisions (need a product answer)

| # | Question | Current behaviour | Risk if wrong |
|---|---|---|---|
| D-1 | **Retention period** — the PRD does not specify one | rows kept forever | table grows without bound; a financial audit usually wants 7 years, a security log often 12 months |
| D-2 | **Who may read the trail** — admin only today | `ADMIN` role | the PRD mentions a support/operations staff role (U-04) that does not exist yet; when it does, decide whether it can read |
| D-3 | **Should reads be audited too?** | not recorded | someone reading the trail leaves no trace |
| D-4 | **Export without a record** | possible if the audit write fails | acceptable for a read, not for a write — confirm |
| D-5 | **PII in metadata** — product names are stored | names only, no customer data | if a product name ever contains a customer's name, it lands in the log |

D-1 and D-4 are the two that need a decision before this is production-grade.
