-- AlterTable
ALTER TABLE `orders`
    ADD COLUMN `shiprocket_order_id` VARCHAR(191) NULL,
    ADD COLUMN `shiprocket_shipment_id` VARCHAR(191) NULL,
    ADD COLUMN `awb_code` VARCHAR(50) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `orders_shiprocket_order_id_key` ON `orders`(`shiprocket_order_id`);

-- CreateIndex
CREATE UNIQUE INDEX `orders_shiprocket_shipment_id_key` ON `orders`(`shiprocket_shipment_id`);
