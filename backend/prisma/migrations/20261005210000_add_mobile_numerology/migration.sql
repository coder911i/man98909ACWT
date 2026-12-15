-- CreateTable
CREATE TABLE `mobile_numerology_rules` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `key` VARCHAR(60) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `rating` VARCHAR(20) NOT NULL,
    `summary` TEXT NOT NULL,
    `data` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `mobile_numerology_rules_type_is_active_idx`(`type`, `is_active`),
    UNIQUE INDEX `mobile_numerology_rules_type_key_key`(`type`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mobile_numerology_reports` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `mobile` VARCHAR(15) NOT NULL,
    `dob` VARCHAR(10) NULL,
    `profession` VARCHAR(60) NULL,
    `verdict` VARCHAR(20) NOT NULL,
    `score` INTEGER NOT NULL,
    `birth_number` INTEGER NULL,
    `destiny_number` INTEGER NULL,
    `total` INTEGER NOT NULL,
    `result` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `mobile_numerology_reports_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `mobile_numerology_reports_mobile_idx`(`mobile`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `mobile_numerology_reports` ADD CONSTRAINT `mobile_numerology_reports_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
