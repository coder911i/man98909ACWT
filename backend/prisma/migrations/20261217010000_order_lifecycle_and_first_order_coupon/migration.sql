-- PRD order lifecycle and the first-order coupon type.
--
-- Enum extension is additive: existing rows keep their current value, and every
-- new value is reachable only when the app sets it.
--
-- MySQL stores an enum as a column type, so the whole list has to be restated.

ALTER TABLE "orders"
  MODIFY COLUMN "status"
  ENUM('pending','paid','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled')
  NOT NULL DEFAULT 'pending';

-- PRD coupon type: first-order. Nullable-safe boolean with a default, so no
-- backfill is needed and every existing coupon keeps behaving exactly as before.
ALTER TABLE "coupons"
  ADD COLUMN IF NOT EXISTS "first_order_only" BOOLEAN NOT NULL DEFAULT false;

-- Rollback:
-- ALTER TABLE "orders"
--   MODIFY COLUMN "status"
--   ENUM('pending','paid','packed','shipped','delivered','cancelled')
--   NOT NULL DEFAULT 'pending';
-- ALTER TABLE "coupons" DROP COLUMN IF EXISTS "first_order_only";
