-- PRD H7.8: feedback after a consultation session.
--
-- Kept on the booking rather than in a separate table: one session, one rating,
-- and the booking is already the record of that session.
--
-- Nullable throughout — a session that has not happened yet has no feedback, and
-- backfilling a rating would be inventing an opinion nobody gave.

ALTER TABLE "consultation_bookings"
  ADD COLUMN IF NOT EXISTS "rating"      TINYINT NULL,
  ADD COLUMN IF NOT EXISTS "feedback"    TEXT NULL,
  ADD COLUMN IF NOT EXISTS "feedback_at" TIMESTAMP NULL;

CREATE INDEX IF NOT EXISTS "consultation_bookings_rating_idx"
  ON "consultation_bookings"("rating");

-- Rollback:
-- DROP INDEX IF EXISTS "consultation_bookings_rating_idx";
-- ALTER TABLE "consultation_bookings"
--   DROP COLUMN IF EXISTS "rating",
--   DROP COLUMN IF EXISTS "feedback",
--   DROP COLUMN IF EXISTS "feedback_at";
