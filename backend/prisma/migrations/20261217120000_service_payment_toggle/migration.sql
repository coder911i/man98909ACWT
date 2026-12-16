-- PRD H7.5: payment is a per-service switch, not a global one.
--
-- A free introductory call and a paid chart reading live side by side, so the
-- toggle belongs on the pairing of consultant and service rather than on either
-- alone.
--
-- Defaults to true, so every existing pairing keeps charging exactly as it does
-- today. Nothing changes until an admin deliberately turns one off.

ALTER TABLE "consultant_services"
  ADD COLUMN IF NOT EXISTS "requires_payment" BOOLEAN NOT NULL DEFAULT true;

-- Rollback:
-- ALTER TABLE "consultant_services" DROP COLUMN IF EXISTS "requires_payment";
