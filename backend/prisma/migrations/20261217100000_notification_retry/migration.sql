-- PRD H3.10: notification failures are retried, not lost.
--
-- An email that never went out is a customer who never heard from us, and nobody
-- notices until they complain. These columns let a retry job find what still needs
-- sending and know how many times it has already tried.
--
-- Additive with safe defaults, so existing log rows read as "attempted once, no
-- retry scheduled" — which is the truth about them.

ALTER TABLE "email_logs"
  ADD COLUMN IF NOT EXISTS "attempt_count"   INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "next_attempt_at" TIMESTAMP NULL,
  ADD COLUMN IF NOT EXISTS "last_attempt_at" TIMESTAMP NULL;

-- The retry job asks "what is due now", so it needs an index that answers it.
CREATE INDEX IF NOT EXISTS "email_logs_status_next_attempt_idx"
  ON "email_logs"("status", "next_attempt_at");

-- Rollback:
-- DROP INDEX IF EXISTS "email_logs_status_next_attempt_idx";
-- ALTER TABLE "email_logs"
--   DROP COLUMN IF EXISTS "attempt_count",
--   DROP COLUMN IF EXISTS "next_attempt_at",
--   DROP COLUMN IF EXISTS "last_attempt_at";
