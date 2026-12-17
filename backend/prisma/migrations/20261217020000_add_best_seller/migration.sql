-- PRD H1.4: Best Sellers with an admin override.
--
-- The ranking itself is computed from order items at read time, so it is never
-- stale. This column is only the override: a product pinned here always shows,
-- whatever the sales ranking says.

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "is_best_seller" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "products_is_best_seller_idx"
  ON "products"("is_best_seller");

-- Rollback:
-- DROP INDEX IF EXISTS "products_is_best_seller_idx";
-- ALTER TABLE "products" DROP COLUMN IF EXISTS "is_best_seller";
