# MIGRATION AUDIT — four pending migrations

**State:** all four are committed in the repository and **none has been executed** against any database. `prisma validate` passes. This document is the pre-flight review before anyone runs them.

---

## 1. The four migrations, in order

| # | Migration | Changes | Destructive? |
|---|---|---|---|
| 1 | `20261216120000_add_newsletter_and_wishlist` | `CREATE TABLE newsletter_subscribers`, `CREATE TABLE wishlist_items` | No |
| 2 | `20261216140000_add_material_and_bracelet_sizes` | `ALTER TABLE products ADD COLUMN material`, `ADD COLUMN bracelet_sizes` | No |
| 3 | `20261216160000_add_audit_logs` | `CREATE TABLE audit_logs` | No |
| 4 | `20261216180000_add_return_requests` | `ALTER TABLE orders ADD COLUMN delivered_at`, `CREATE TABLE return_requests`, one `UPDATE` backfill | No |

**Total:** 5 new tables, 3 nullable columns, 1 bounded backfill. No `DROP`, no `DELETE`, no column removed, no type narrowed, no `NOT NULL` added to an existing table.

## 2. Ordering and dependencies

The order above is the only valid order, because later code depends on earlier tables:

- `wishlist_items` and `newsletter_subscribers` are referenced by the wishlist and newsletter controllers.
- `products.material` / `bracelet_sizes` are read by the product serializer; the code tolerates their absence (they are nullable and simply return `null`), so this one is the only migration that could be delayed without breaking a write path.
- `audit_logs` is written by the inventory and export paths. **Missing it does not error** — `recordAudit` fails soft — so running code before this migration produces a *silent gap in the audit trail*, not a visible failure. This is the most dangerous of the four to forget.
- `return_requests` and `orders.delivered_at` are required by the returns feature; without them every return request fails.

`prisma migrate deploy` applies them in timestamp order automatically, which matches the required sequence.

## 3. Data-loss risk

| Concern | Finding |
|---|---|
| Existing rows affected | Only the `return_requests` backfill touches existing data, and only `orders.delivered_at`, which is **newly added and therefore always NULL** at that point. |
| Backfill scope | `WHERE o.status = 'delivered' AND o.delivered_at IS NULL` — bounded to delivered orders with no timestamp. |
| Backfill accuracy | It uses `MIN(created_at)` of the first tracking row whose label contains "deliver". If an order has no such tracking row it stays NULL, and the returns service then **refuses to guess** rather than admitting a wrong window. |
| Rollback data loss | Dropping the new tables loses only data created after deployment. `orders.delivered_at` is derived, not authored — losing it is recoverable by re-running the backfill. |

## 4. Schema consistency

`npx prisma validate` → **valid**. Every model, relation and index in `schema.prisma` has matching SQL in the migration files:

- `ReturnRequest` ↔ `return_requests` (FK to `orders` with `ON DELETE CASCADE`)
- `AuditLog` ↔ `audit_logs` (**deliberately no FK** — a cascade would delete history when an account is removed)
- `Order.deliveredAt` ↔ `orders.delivered_at`

## 5. Verification status

| Check | Result |
|---|---|
| SQL parses / is syntactically valid MySQL | Reviewed by hand; **not executed** |
| `prisma validate` | **PASS** |
| Applied to a disposable test database | **NOT DONE** — no database is reachable from this environment |
| Rollback tested | **NOT DONE** — same reason |

**Not verified, and not claimed:** the migrations have never run against a real MySQL instance here. The first real run should be on a disposable database, not production.

## 6. Application procedure

```
1. Snapshot:      mysqldump <db> > pre_migration_backup.sql
2. Apply:         npx prisma migrate deploy
3. Verify:        SELECT COUNT(*) FROM audit_logs;           -- table exists
                  SHOW COLUMNS FROM orders LIKE 'delivered_at';
                  SELECT COUNT(*) FROM return_requests;
4. Deploy code:   only after step 3 passes
5. Smoke test:    edit one product's stock  → a row appears in audit_logs
                  open /returns               → page loads without a 500
```

**Order matters more than usual here:** three of the four write paths fail soft, so deploying code first produces a working-looking site with an audit trail that is quietly empty.

## 7. Rollback

Reverse order, and only if the code that uses them is rolled back first:

```sql
-- 4
ALTER TABLE `return_requests` DROP FOREIGN KEY `return_requests_order_id_fkey`;
DROP TABLE `return_requests`;
ALTER TABLE `orders` DROP COLUMN `delivered_at`;

-- 3
DROP TABLE `audit_logs`;

-- 2
ALTER TABLE `products` DROP COLUMN `bracelet_sizes`, DROP COLUMN `material`;

-- 1
DROP TABLE `wishlist_items`;
DROP TABLE `newsletter_subscribers`;
```

Each drop destroys data created after deployment. Take the dump first.
