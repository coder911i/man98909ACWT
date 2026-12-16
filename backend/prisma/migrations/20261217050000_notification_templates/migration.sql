-- PRD H3.9: notification templates an admin can edit without a deploy.
--
-- The PRD's rule is that routine updates never need a code change. Message wording
-- is the most routine update there is.
--
-- Nullable with no default: an empty table means "use the shipped copy", so an
-- install that never touches this behaves exactly as before.

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "message_templates" TEXT;

-- Rollback:
-- ALTER TABLE "store_settings" DROP COLUMN IF EXISTS "message_templates";
