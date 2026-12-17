-- PRD H1.5: the "New Arrival" badge window and rail size, admin-editable.
--
-- Both were fixed numbers in the frontend. A shop that receives stock monthly and
-- one that receives it weekly need different windows, and that is a business
-- setting, not a deploy.
--
-- Additive with defaults, so existing installs behave exactly as before.

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "new_arrival_days"  INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS "new_arrival_count" INTEGER NOT NULL DEFAULT 8;

-- Rollback:
-- ALTER TABLE "store_settings"
--   DROP COLUMN IF EXISTS "new_arrival_days",
--   DROP COLUMN IF EXISTS "new_arrival_count";
