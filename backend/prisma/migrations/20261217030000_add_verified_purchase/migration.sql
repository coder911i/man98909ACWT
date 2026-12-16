-- PRD H1.8: "Verified Purchase" badge on reviews.
--
-- Defaults to false and is only ever set by the server, from the reviewer's own
-- completed orders. Existing reviews stay unverified, which is correct: there is
-- no evidence for them either way.

ALTER TABLE "reviews"
  ADD COLUMN IF NOT EXISTS "is_verified_purchase" BOOLEAN NOT NULL DEFAULT false;

-- Rollback:
-- ALTER TABLE "reviews" DROP COLUMN IF EXISTS "is_verified_purchase";
