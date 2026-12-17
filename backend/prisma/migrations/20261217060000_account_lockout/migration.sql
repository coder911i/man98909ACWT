-- PRD H9.3: brute-force protection per account.
--
-- IP rate limiting already exists; this is the other half. An attacker spreading
-- attempts across many IPs still gets locked out of the one account they want.
--
-- Both columns are additive with safe defaults, so no backfill is needed and
-- every existing account starts unlocked.

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "locked_until" TIMESTAMP NULL;

-- Rollback:
-- ALTER TABLE "users"
--   DROP COLUMN IF EXISTS "failed_login_attempts",
--   DROP COLUMN IF EXISTS "locked_until";
