-- Editable homepage copy (PRD "Banner and Content — Why Choose Us", P1).
-- Additive: one new table, no existing table touched.

CREATE TABLE `content_points` (
  `id` VARCHAR(191) NOT NULL,
  `section` VARCHAR(40) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `detail` VARCHAR(300) NULL,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  INDEX `content_points_section_is_active_sort_order_idx`(`section`, `is_active`, `sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
