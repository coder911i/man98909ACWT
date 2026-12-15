-- AlterTable
ALTER TABLE `Category` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `subcategories` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;
