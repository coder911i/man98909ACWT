-- PRD H6.10: live freight from Shiprocket, as an admin choice.
--
--   'flat' - the admin's shipping_fee, whatever the destination (today's behaviour)
--   'live' - Shiprocket's own quote for this pickup-to-delivery pair
--
-- Defaults to 'flat', so every existing install keeps charging exactly what it
-- charges today. Turning it on is a deliberate act.

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "shipping_rate_mode" VARCHAR(10) NOT NULL DEFAULT 'flat';

-- Rollback:
-- ALTER TABLE "store_settings" DROP COLUMN IF EXISTS "shipping_rate_mode";
