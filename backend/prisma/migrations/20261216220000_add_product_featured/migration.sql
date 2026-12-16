-- Curated "featured" flag for the homepage row (PRD R06).
-- Additive only: one nullable-free boolean with a default, plus its index.
-- Existing rows become is_featured = 0, so nothing is featured until an admin
-- features it deliberately.

ALTER TABLE `products` ADD COLUMN `is_featured` BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX `products_is_featured_is_active_idx` ON `products`(`is_featured`, `is_active`);
