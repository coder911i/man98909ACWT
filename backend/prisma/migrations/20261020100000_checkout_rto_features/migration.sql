-- AlterTable
ALTER TABLE `addresses` ADD COLUMN `landmark` VARCHAR(150) NULL,
    ADD COLUMN `line2` VARCHAR(255) NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `cod_confirm_token` VARCHAR(64) NULL,
    ADD COLUMN `cod_confirmed_at` DATETIME(3) NULL,
    ADD COLUMN `estimated_delivery_from` DATETIME(3) NULL,
    ADD COLUMN `estimated_delivery_to` DATETIME(3) NULL,
    ADD COLUMN `prepaid_discount` DECIMAL(10, 2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `store_settings` ADD COLUMN `add_on_max_price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `cod_advance_covers_delivery` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `cod_requires_account` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `delivery_max_days` INTEGER NOT NULL DEFAULT 6,
    ADD COLUMN `delivery_min_days` INTEGER NOT NULL DEFAULT 4,
    ADD COLUMN `prepaid_discount_max` DECIMAL(10, 2) NULL,
    ADD COLUMN `prepaid_discount_type` VARCHAR(10) NOT NULL DEFAULT 'none',
    ADD COLUMN `prepaid_discount_value` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `unserviceable_pincodes` TEXT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `orders_cod_confirm_token_key` ON `orders`(`cod_confirm_token`);
