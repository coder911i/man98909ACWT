-- CreateTable
CREATE TABLE `rudraksha_reports` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `dob` VARCHAR(10) NOT NULL,
    `time_of_birth` VARCHAR(5) NULL,
    `place_of_birth` VARCHAR(150) NULL,
    `concern` VARCHAR(40) NULL,
    `mulank` INTEGER NOT NULL,
    `bhagyank` INTEGER NOT NULL,
    `rashi` VARCHAR(20) NULL,
    `picks` VARCHAR(40) NOT NULL,
    `result` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `rudraksha_reports_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `rudraksha_reports_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `rudraksha_reports` ADD CONSTRAINT `rudraksha_reports_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
