-- Site-wide FAQs (PRD "Banner and Content — FAQs", P1).
-- Additive: one new table, no existing table touched.

CREATE TABLE `faq_entries` (
  `id` VARCHAR(191) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `question` VARCHAR(300) NOT NULL,
  `answer` TEXT NOT NULL,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  INDEX `faq_entries_is_active_category_sort_order_idx`(`is_active`, `category`, `sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
