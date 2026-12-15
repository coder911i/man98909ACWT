-- AlterTable
ALTER TABLE `orders` ADD COLUMN `advance_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `store_settings`
    ADD COLUMN `cod_advance_enabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `cod_advance_above` DECIMAL(10, 2) NOT NULL DEFAULT 1500,
    ADD COLUMN `cod_advance_amount` DECIMAL(10, 2) NOT NULL DEFAULT 49,
    ADD COLUMN `cod_advance_high_above` DECIMAL(10, 2) NULL,
    ADD COLUMN `cod_advance_high_amount` DECIMAL(10, 2) NOT NULL DEFAULT 99;
