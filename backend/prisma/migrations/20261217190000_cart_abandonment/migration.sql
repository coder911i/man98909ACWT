-- PRD H10.3: cart abandonment.
--
-- The signal has to come from the client: only the browser knows that someone
-- looked at their cart and left. `last_viewed_at` is written when the cart page is
-- opened; `converted_at` when an order is placed from it.
--
-- A cart that was viewed, still has items, and never converted past the window is
-- abandoned. Both nullable: no existing cart has either signal, which is the truth.

ALTER TABLE "carts"
  ADD COLUMN IF NOT EXISTS "last_viewed_at" TIMESTAMP NULL,
  ADD COLUMN IF NOT EXISTS "converted_at"   TIMESTAMP NULL;

-- The KPI asks "viewed in the window and not converted", so it needs this.
CREATE INDEX IF NOT EXISTS "carts_last_viewed_converted_idx"
  ON "carts"("last_viewed_at", "converted_at");

-- Rollback:
-- DROP INDEX IF EXISTS "carts_last_viewed_converted_idx";
-- ALTER TABLE "carts"
--   DROP COLUMN IF EXISTS "last_viewed_at",
--   DROP COLUMN IF EXISTS "converted_at";
