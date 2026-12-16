-- Homepage banners (PRD "Banner and Content — Hero banners", P1).
-- Additive: one new table, no existing table touched.

CREATE TABLE `banners` (
  `id` VARCHAR(191) NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `subtitle` VARCHAR(300) NULL,
  `cta_label` VARCHAR(60) NULL,
  `cta_href` VARCHAR(300) NULL,
  `image_url` VARCHAR(300) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `starts_at` DATETIME(3) NULL,
  `ends_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  INDEX `banners_is_active_sort_order_idx`(`is_active`, `sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
