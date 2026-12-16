-- PRD H6.14: per-product SEO an admin can tune.
--
-- The site generates a title and description from the product itself, which is
-- fine until someone knows the phrase people actually search for.
--
-- All nullable: when empty the generated values are used, so nothing changes for
-- products nobody has tuned. Lengths match what search engines actually show
-- (70 / 160) so the admin cannot write something that will be truncated anyway.

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "meta_title"       VARCHAR(70) NULL,
  ADD COLUMN IF NOT EXISTS "meta_description" VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS "meta_keywords"    VARCHAR(255) NULL;

-- Rollback:
-- ALTER TABLE "products"
--   DROP COLUMN IF EXISTS "meta_title",
--   DROP COLUMN IF EXISTS "meta_description",
--   DROP COLUMN IF EXISTS "meta_keywords";
