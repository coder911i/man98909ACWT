-- CreateTable
CREATE TABLE `consultation_services` (
    `id` VARCHAR(191) NOT NULL,
    `category` ENUM('astrology', 'numerology', 'vastu') NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `tagline` VARCHAR(300) NULL,
    `short_description` VARCHAR(500) NULL,
    `content` JSON NULL,
    `image_url` VARCHAR(500) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `consultation_services_slug_key`(`slug`),
    INDEX `consultation_services_category_sort_order_idx`(`category`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consultants` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `photo_url` VARCHAR(500) NULL,
    `headline` VARCHAR(200) NULL,
    `bio` TEXT NULL,
    `experience_years` INTEGER NOT NULL DEFAULT 0,
    `specialisations` JSON NOT NULL,
    `languages` JSON NOT NULL,
    `default_fee` DECIMAL(10, 2) NOT NULL,
    `duration_minutes` INTEGER NOT NULL DEFAULT 15,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `consultants_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consultant_availability` (
    `id` VARCHAR(191) NOT NULL,
    `consultant_id` VARCHAR(191) NOT NULL,
    `weekday` INTEGER NOT NULL,
    `start_time` VARCHAR(5) NOT NULL,
    `end_time` VARCHAR(5) NOT NULL,

    INDEX `consultant_availability_consultant_id_weekday_idx`(`consultant_id`, `weekday`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consultant_services` (
    `consultant_id` VARCHAR(191) NOT NULL,
    `service_id` VARCHAR(191) NOT NULL,
    `fee` DECIMAL(10, 2) NULL,

    PRIMARY KEY (`consultant_id`, `service_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consultation_bookings` (
    `id` VARCHAR(191) NOT NULL,
    `ref` VARCHAR(20) NOT NULL,
    `service_id` VARCHAR(191) NOT NULL,
    `consultant_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `customer_name` VARCHAR(150) NOT NULL,
    `customer_email` VARCHAR(150) NOT NULL,
    `customer_phone` VARCHAR(20) NOT NULL,
    `date_of_birth` VARCHAR(20) NULL,
    `time_of_birth` VARCHAR(20) NULL,
    `place_of_birth` VARCHAR(200) NULL,
    `concerns` JSON NOT NULL,
    `concern_note` TEXT NULL,
    `slot_start` DATETIME(3) NOT NULL,
    `slot_end` DATETIME(3) NOT NULL,
    `duration_minutes` INTEGER NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('pending_payment', 'paid', 'cancelled', 'completed') NOT NULL DEFAULT 'pending_payment',
    `active_slot` VARCHAR(100) NULL,
    `payu_txn_id` VARCHAR(40) NOT NULL,
    `payu_payment_id` VARCHAR(100) NULL,
    `paid_at` DATETIME(3) NULL,
    `admin_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `consultation_bookings_ref_key`(`ref`),
    UNIQUE INDEX `consultation_bookings_active_slot_key`(`active_slot`),
    UNIQUE INDEX `consultation_bookings_payu_txn_id_key`(`payu_txn_id`),
    INDEX `consultation_bookings_consultant_id_slot_start_idx`(`consultant_id`, `slot_start`),
    INDEX `consultation_bookings_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `consultant_availability` ADD CONSTRAINT `consultant_availability_consultant_id_fkey` FOREIGN KEY (`consultant_id`) REFERENCES `consultants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consultant_services` ADD CONSTRAINT `consultant_services_consultant_id_fkey` FOREIGN KEY (`consultant_id`) REFERENCES `consultants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consultant_services` ADD CONSTRAINT `consultant_services_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `consultation_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consultation_bookings` ADD CONSTRAINT `consultation_bookings_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `consultation_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consultation_bookings` ADD CONSTRAINT `consultation_bookings_consultant_id_fkey` FOREIGN KEY (`consultant_id`) REFERENCES `consultants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consultation_bookings` ADD CONSTRAINT `consultation_bookings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

