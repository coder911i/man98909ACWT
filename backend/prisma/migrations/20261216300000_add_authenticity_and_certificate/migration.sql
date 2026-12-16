-- PRD features 15 (Authenticity Information) and 16 (Certificate Availability).
--
-- Additive only: every column is nullable, so existing rows stay valid and no
-- backfill is needed. A product with no evidence simply shows no claim.

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "authenticity_status" VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "source_info"         VARCHAR(200),
  ADD COLUMN IF NOT EXISTS "quality_grade"       VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "testing_info"        VARCHAR(200),
  ADD COLUMN IF NOT EXISTS "certificate_lab"     VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "certificate_number"  VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "certificate_date"    TIMESTAMP(3);

-- Rollback:
-- ALTER TABLE "products"
--   DROP COLUMN IF EXISTS "authenticity_status",
--   DROP COLUMN IF EXISTS "source_info",
--   DROP COLUMN IF EXISTS "quality_grade",
--   DROP COLUMN IF EXISTS "testing_info",
--   DROP COLUMN IF EXISTS "certificate_lab",
--   DROP COLUMN IF EXISTS "certificate_number",
--   DROP COLUMN IF EXISTS "certificate_date";
