-- AlterTable
ALTER TABLE `product_option_groups` ADD COLUMN `show_when_group` VARCHAR(100) NULL,
    ADD COLUMN `show_when_path` VARCHAR(150) NULL;
