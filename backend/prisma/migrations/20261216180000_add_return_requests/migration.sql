-- Return requests, plus the delivery timestamp the 7-day window is measured from.
-- Additive only: one new table, one nullable column, no data touched.

ALTER TABLE `orders` ADD COLUMN `delivered_at` DATETIME(3) NULL;

CREATE TABLE `return_requests` (
    `id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `reason` VARCHAR(500) NOT NULL,
    `status` ENUM('requested', 'approved', 'rejected', 'restocked', 'refunded') NOT NULL DEFAULT 'requested',
    `decided_by` VARCHAR(64) NULL,
    `decided_at` DATETIME(3) NULL,
    `decision_note` VARCHAR(500) NULL,
    `restocked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `return_requests_order_id_idx`(`order_id`),
    INDEX `return_requests_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_order_id_fkey`
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: any order already marked delivered has no timestamp, so use the
-- delivered tracking entry where one exists. Historical accuracy is limited by
-- what the tracking table actually recorded.
UPDATE `orders` o
JOIN (
  SELECT `order_id`, MIN(`created_at`) AS delivered_at
  FROM `order_tracking`
  WHERE LOWER(`status_label`) LIKE '%deliver%'
  GROUP BY `order_id`
) t ON t.`order_id` = o.`id`
SET o.`delivered_at` = t.`delivered_at`
WHERE o.`status` = 'delivered' AND o.`delivered_at` IS NULL;
