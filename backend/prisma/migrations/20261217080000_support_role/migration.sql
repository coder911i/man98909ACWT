-- PRD H9.4: a support/operations role.
--
-- Least privilege: support can do the daily work (find an order, answer a ticket,
-- reschedule a consultation) without being able to move money or change the
-- shop's rules.
--
-- MySQL stores an enum as a column type, so the list is restated in full. Adding
-- a value at the end is additive: no existing row changes.

ALTER TABLE "users"
  MODIFY COLUMN "role"
  ENUM('USER','ASTROLOGER','ADMIN','SUPPORT')
  NOT NULL DEFAULT 'USER';

-- Rollback (fails if any row already uses SUPPORT - reassign them first):
-- ALTER TABLE "users"
--   MODIFY COLUMN "role" ENUM('USER','ASTROLOGER','ADMIN') NOT NULL DEFAULT 'USER';
