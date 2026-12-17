-- PRD B5: content that was hard-coded in the app is now admin-editable.
--
-- "Why Choose Us" points and the WhatsApp number/message/hours were constants in
-- the frontend. The PRD requires routine updates to never need a code change.
--
-- All columns are nullable with sane defaults, so existing rows stay valid.

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "why_choose_us_points"   TEXT,
  ADD COLUMN IF NOT EXISTS "whatsapp_number"        VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "whatsapp_message"       VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "whatsapp_support_hours" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "whatsapp_visible"       BOOLEAN NOT NULL DEFAULT true;

-- Rollback:
-- ALTER TABLE "store_settings"
--   DROP COLUMN IF EXISTS "why_choose_us_points",
--   DROP COLUMN IF EXISTS "whatsapp_number",
--   DROP COLUMN IF EXISTS "whatsapp_message",
--   DROP COLUMN IF EXISTS "whatsapp_support_hours",
--   DROP COLUMN IF EXISTS "whatsapp_visible";
