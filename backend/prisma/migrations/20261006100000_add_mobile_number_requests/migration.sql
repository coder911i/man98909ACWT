-- CreateTable
CREATE TABLE `mobile_number_requests` (
    `id` VARCHAR(191) NOT NULL,
    `ref` VARCHAR(20) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `date_of_birth` DATE NOT NULL,
    `time_of_birth` VARCHAR(50) NOT NULL,
    `place_of_birth` VARCHAR(150) NOT NULL,
    `current_city_state` VARCHAR(150) NOT NULL,
    `whatsapp` VARCHAR(15) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `objective` VARCHAR(100) NOT NULL,
    `objective_other` VARCHAR(300) NULL,
    `consent_at` DATETIME(3) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'new',
    `admin_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `mobile_number_requests_ref_key`(`ref`),
    INDEX `mobile_number_requests_status_created_at_idx`(`status`, `created_at`),
    INDEX `mobile_number_requests_whatsapp_idx`(`whatsapp`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

