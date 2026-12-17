-- PRD H2: the Product-on-Demand quote and approval flow.
--
-- A request is not a sale until a human has priced it, so the price, the timeline
-- and who quoted it are recorded together.
--
-- All nullable: an existing pending request has not been quoted, which is the
-- truth. No backfill, no behaviour change.

ALTER TABLE "product_on_demand_submissions"
  ADD COLUMN IF NOT EXISTS "quote_amount"      DECIMAL(10,2) NULL,
  ADD COLUMN IF NOT EXISTS "quote_timeline"    VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS "quote_note"        TEXT NULL,
  ADD COLUMN IF NOT EXISTS "quoted_at"         TIMESTAMP NULL,
  ADD COLUMN IF NOT EXISTS "quoted_by"         VARCHAR(191) NULL,
  ADD COLUMN IF NOT EXISTS "customer_decision" VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS "decision_at"       TIMESTAMP NULL,
  ADD COLUMN IF NOT EXISTS "decline_reason"    TEXT NULL,
  ADD COLUMN IF NOT EXISTS "production_notes"  TEXT NULL,
  ADD COLUMN IF NOT EXISTS "order_id"          VARCHAR(191) NULL,
  ADD COLUMN IF NOT EXISTS "custom_size"       VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS "custom_charge"     DECIMAL(10,2) NULL;

-- The admin queue asks "what is waiting on me", so it needs an index on status.
CREATE INDEX IF NOT EXISTS "product_on_demand_submissions_status_created_idx"
  ON "product_on_demand_submissions"("status", "created_at");

-- Rollback:
-- DROP INDEX IF EXISTS "product_on_demand_submissions_status_created_idx";
-- ALTER TABLE "product_on_demand_submissions"
--   DROP COLUMN IF EXISTS "quote_amount", DROP COLUMN IF EXISTS "quote_timeline",
--   DROP COLUMN IF EXISTS "quote_note", DROP COLUMN IF EXISTS "quoted_at",
--   DROP COLUMN IF EXISTS "quoted_by", DROP COLUMN IF EXISTS "customer_decision",
--   DROP COLUMN IF EXISTS "decision_at", DROP COLUMN IF EXISTS "decline_reason",
--   DROP COLUMN IF EXISTS "production_notes", DROP COLUMN IF EXISTS "order_id",
--   DROP COLUMN IF EXISTS "custom_size", DROP COLUMN IF EXISTS "custom_charge";
