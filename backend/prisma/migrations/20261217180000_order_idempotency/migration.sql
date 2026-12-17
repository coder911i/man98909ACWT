-- PRD Phase G: double-click on "Place order" must not create two orders.
--
-- The client sends a key per checkout attempt; the unique index makes the second
-- request lose at the database, not at a race-prone check in application code.
-- A read-then-write check in Node loses this race every time two requests arrive
-- close enough together.
--
-- Nullable and unique: orders created without a key (admin, scripts, older
-- clients) still work, and MySQL allows repeated NULLs in a unique index.

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "idempotency_key" VARCHAR(80) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "orders_idempotency_key_key"
  ON "orders"("idempotency_key");

-- Rollback:
-- DROP INDEX IF EXISTS "orders_idempotency_key_key";
-- ALTER TABLE "orders" DROP COLUMN IF EXISTS "idempotency_key";
