-- AlterTable
ALTER TABLE `User` ADD COLUMN `phone_verified` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `coupons` ADD COLUMN `requires_login` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `phone_otps` (
    `id` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `code_hash` VARCHAR(64) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `expires_at` DATETIME(3) NOT NULL,
    `consumed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `phone_otps_phone_created_at_idx`(`phone`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
