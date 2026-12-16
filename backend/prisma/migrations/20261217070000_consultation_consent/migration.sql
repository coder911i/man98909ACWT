-- PRD H8.6 / DPDP: recorded consent for consultation birth details.
--
-- Nullable, because existing bookings were taken before consent was captured and
-- backfilling a timestamp would be inventing consent that was never given.
-- New bookings always set it.

ALTER TABLE "consultation_bookings"
  ADD COLUMN IF NOT EXISTS "consent_at" TIMESTAMP NULL;

-- Rollback:
-- ALTER TABLE "consultation_bookings" DROP COLUMN IF EXISTS "consent_at";
