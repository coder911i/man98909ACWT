-- PRD H6.5: a variant is a sellable thing, not just a price nudge.
--
-- Without its own SKU a variant cannot be counted in stock or matched to a
-- shipment line; without its own stock the shop oversells the popular size while
-- the rare one sits unsold.
--
-- All nullable: an existing option keeps behaving exactly as before (a delta on
-- the parent) until an admin fills these in. No backfill, no behaviour change.

ALTER TABLE "product_option_choices"
  ADD COLUMN IF NOT EXISTS "sku"            VARCHAR(60) NULL,
  ADD COLUMN IF NOT EXISTS "stock_quantity" INTEGER NULL,
  ADD COLUMN IF NOT EXISTS "price"          DECIMAL(10,2) NULL;

-- SKU must be unique when present. MySQL allows repeated NULLs in a unique index,
-- which is exactly what we want for the options that do not have one yet.
CREATE UNIQUE INDEX IF NOT EXISTS "product_option_choices_sku_key"
  ON "product_option_choices"("sku");

-- Rollback:
-- DROP INDEX IF EXISTS "product_option_choices_sku_key";
-- ALTER TABLE "product_option_choices"
--   DROP COLUMN IF EXISTS "sku",
--   DROP COLUMN IF EXISTS "stock_quantity",
--   DROP COLUMN IF EXISTS "price";
