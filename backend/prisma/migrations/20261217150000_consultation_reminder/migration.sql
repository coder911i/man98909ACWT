-- PRD H3.6: the consultation reminder email.
--
-- Written BEFORE the send, so a crash mid-send does not produce a second email on
-- the next run. Rolled back if the send fails, so a genuine failure is retried
-- rather than silently dropped.
--
-- Nullable: every existing booking has not been reminded, which is the truth.

ALTER TABLE "consultation_bookings"
  ADD COLUMN IF NOT EXISTS "reminder_sent_at" TIMESTAMP NULL;

-- The reminder job asks "what is due in the next 24 hours and not yet reminded",
-- so it needs an index that answers it.
CREATE INDEX IF NOT EXISTS "consultation_bookings_status_slot_reminder_idx"
  ON "consultation_bookings"("status", "slot_start", "reminder_sent_at");

-- Rollback:
-- DROP INDEX IF EXISTS "consultation_bookings_status_slot_reminder_idx";
-- ALTER TABLE "consultation_bookings" DROP COLUMN IF EXISTS "reminder_sent_at";
