-- PRD H7.9: a consultation the catalogue does not list.
--
-- Sometimes a customer needs something that is not one of the four services: a
-- specific muhurat, a combined reading, a question that does not fit. Forcing that
-- into the booking table would mean inventing a service for it, so it gets its own
-- record and an admin decides whether and how to take it on.

CREATE TABLE IF NOT EXISTS "consultation_requests" (
  "id"             VARCHAR(191) NOT NULL,
  "ref"            VARCHAR(50)  NOT NULL,
  "full_name"      VARCHAR(150) NOT NULL,
  "email"          VARCHAR(150) NULL,
  "phone"          VARCHAR(50)  NOT NULL,
  "topic"          VARCHAR(200) NOT NULL,
  "details"        TEXT         NULL,
  "preferred_date" VARCHAR(50)  NULL,
  "budget"         VARCHAR(100) NULL,
  "status"         VARCHAR(30)  NOT NULL DEFAULT 'pending',
  "admin_note"     TEXT         NULL,
  "quoted_amount"  DECIMAL(10,2) NULL,
  "responded_at"   TIMESTAMP    NULL,
  "responded_by"   VARCHAR(191) NULL,
  "booking_id"     VARCHAR(191) NULL,
  "created_at"     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  UNIQUE KEY "consultation_requests_ref_key" ("ref"),
  KEY "consultation_requests_status_created_idx" ("status", "created_at")
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Rollback:
-- DROP TABLE IF EXISTS "consultation_requests";
