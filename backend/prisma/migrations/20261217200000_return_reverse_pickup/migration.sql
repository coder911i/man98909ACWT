-- PRD H4.5: the reverse pickup, once the courier has booked it.
--
-- Nullable: a return approved while Shiprocket is unreachable (or unconfigured)
-- simply has none, and the admin arranges it by hand. No backfill, no behaviour
-- change for existing returns.

ALTER TABLE "return_requests"
  ADD COLUMN IF NOT EXISTS "reverse_pickup_id" VARCHAR(60) NULL,
  ADD COLUMN IF NOT EXISTS "reverse_awb"       VARCHAR(60) NULL;

-- Rollback:
-- ALTER TABLE "return_requests"
--   DROP COLUMN IF EXISTS "reverse_pickup_id",
--   DROP COLUMN IF EXISTS "reverse_awb";
