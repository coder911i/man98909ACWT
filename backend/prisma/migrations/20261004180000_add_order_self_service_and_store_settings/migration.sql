-- AlterTable
ALTER TABLE `orders`
    ADD COLUMN `cod_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `delivery_preferred_date` DATETIME(3) NULL,
    ADD COLUMN `delivery_note` VARCHAR(300) NULL,
    ADD COLUMN `cancelled_at` DATETIME(3) NULL,
    ADD COLUMN `cancel_reason` VARCHAR(300) NULL,
    ADD COLUMN `refund_required` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `store_settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `shipping_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `free_shipping_above` DECIMAL(10, 2) NULL,
    `cod_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `cod_enabled` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
