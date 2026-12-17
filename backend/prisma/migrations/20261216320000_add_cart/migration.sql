-- PRD cart table: a server-side account cart, so a guest cart can be merged into
-- it on login instead of being lost.
--
-- Additive only: two new tables, no existing table is altered.

CREATE TABLE IF NOT EXISTS "carts" (
  "id"         TEXT         NOT NULL,
  "user_id"    TEXT         NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "carts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "carts_user_id_key" ON "carts"("user_id");

CREATE TABLE IF NOT EXISTS "cart_items" (
  "id"         TEXT         NOT NULL,
  "cart_id"    TEXT         NOT NULL,
  "product_id" TEXT         NOT NULL,
  "choice_ids" VARCHAR(500) NOT NULL DEFAULT '',
  "line_key"   VARCHAR(600) NOT NULL,
  "quantity"   INTEGER      NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "cart_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "cart_items_cart_id_line_key_key"
  ON "cart_items"("cart_id", "line_key");
CREATE INDEX IF NOT EXISTS "cart_items_cart_id_idx" ON "cart_items"("cart_id");

DO $$ BEGIN
  ALTER TABLE "carts"
    ADD CONSTRAINT "carts_user_id_fkey" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "cart_items"
    ADD CONSTRAINT "cart_items_cart_id_fkey" FOREIGN KEY ("cart_id")
    REFERENCES "carts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "cart_items"
    ADD CONSTRAINT "cart_items_product_id_fkey" FOREIGN KEY ("product_id")
    REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Rollback:
-- DROP TABLE IF EXISTS "cart_items";
-- DROP TABLE IF EXISTS "carts";
