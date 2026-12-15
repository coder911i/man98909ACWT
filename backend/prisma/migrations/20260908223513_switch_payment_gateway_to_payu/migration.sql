-- DropIndex
DROP INDEX `orders_razorpay_order_id_key` ON `orders`;

-- DropIndex
DROP INDEX `payments_razorpay_payment_id_key` ON `payments`;

-- AlterTable
ALTER TABLE `orders` DROP COLUMN `razorpay_order_id`,
    ADD COLUMN `payu_txn_id` VARCHAR(191) NULL,
    MODIFY `payment_method` ENUM('payu', 'cod') NOT NULL DEFAULT 'payu';

-- AlterTable
ALTER TABLE `payments` DROP COLUMN `razorpay_order_id`,
    DROP COLUMN `razorpay_payment_id`,
    DROP COLUMN `razorpay_signature`,
    ADD COLUMN `payu_hash` VARCHAR(255) NOT NULL,
    ADD COLUMN `payu_payment_id` VARCHAR(100) NOT NULL,
    ADD COLUMN `payu_txn_id` VARCHAR(100) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `orders_payu_txn_id_key` ON `orders`(`payu_txn_id`);

-- CreateIndex
CREATE UNIQUE INDEX `payments_payu_payment_id_key` ON `payments`(`payu_payment_id`);
