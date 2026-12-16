-- PRD feature 17 (Origin & Material Details): the category-specific fields that
-- were still missing.
--
-- Additive and nullable, so existing rows stay valid and no backfill is needed.

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "carat"      VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "colour"     VARCHAR(60),
  ADD COLUMN IF NOT EXISTS "bead_count" INTEGER,
  ADD COLUMN IF NOT EXISTS "length_mm"  VARCHAR(30);

-- Rollback:
-- ALTER TABLE "products"
--   DROP COLUMN IF EXISTS "carat",
--   DROP COLUMN IF EXISTS "colour",
--   DROP COLUMN IF EXISTS "bead_count",
--   DROP COLUMN IF EXISTS "length_mm";
