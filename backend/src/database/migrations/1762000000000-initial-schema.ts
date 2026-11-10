import type { MigrationInterface, QueryRunner } from "typeorm";
import { installSearchSupport } from "../search-support.js";

/**
 * Baseline marketplace schema. It matches the entity metadata exactly;
 * the integration suite fails if entities and migrations drift apart.
 * Run against an empty database (or a Neon branch) with `npm run db:migrate`.
 */
export class InitialSchema1762000000000 implements MigrationInterface {
  name = "InitialSchema1762000000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(
      'CREATE TABLE "profiles" ("id" text NOT NULL, "email" text, "name" text, "avatar_url" text, "is_seller" boolean NOT NULL DEFAULT false, "store_name" text, "bio" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_8e520eb4da7dc01d0e190447c8e" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE TABLE "categories" ("id" SERIAL NOT NULL, "slug" text NOT NULL, "name" text NOT NULL, "description" text, "sort_order" integer NOT NULL DEFAULT \'0\', CONSTRAINT "UQ_420d9f679d41281f282f5bc7d09" UNIQUE ("slug"), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      "CREATE TYPE \"public\".\"products_status_enum\" AS ENUM('draft', 'published', 'archived')",
    );
    await queryRunner.query(
      'CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "seller_id" text NOT NULL, "category_id" integer, "slug" text NOT NULL, "title" text NOT NULL, "tagline" text, "description" text, "features" text array NOT NULL DEFAULT \'{}\', "tags" text array NOT NULL DEFAULT \'{}\', "target_audience" text, "seo_title" text, "seo_description" text, "price_cents" integer NOT NULL DEFAULT \'0\', "discount_percent" integer NOT NULL DEFAULT \'0\', "discount_ends_at" TIMESTAMP WITH TIME ZONE, "status" "public"."products_status_enum" NOT NULL DEFAULT \'draft\', "version" text DEFAULT \'1.0.0\', "file_key" text, "file_name" text, "file_size" bigint, "thumbnail_key" text, "screenshot_keys" text array NOT NULL DEFAULT \'{}\', "sales_count" integer NOT NULL DEFAULT \'0\', "view_count" integer NOT NULL DEFAULT \'0\', "rating_avg" numeric(3,2) NOT NULL DEFAULT \'0\', "rating_count" integer NOT NULL DEFAULT \'0\', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"), CONSTRAINT "products_discount_percent_check" CHECK (discount_percent BETWEEN 0 AND 90), CONSTRAINT "products_price_cents_check" CHECK (price_cents >= 0), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_1846199852a695713b1f8f5e9a" ON "products"  ("status")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_9a5f6868c96e0069e699f33e12" ON "products"  ("category_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_425ee27c69d6b8adc5d6475dcf" ON "products"  ("seller_id")',
    );
    await queryRunner.query(
      'CREATE TABLE "wishlist_items" ("user_id" text NOT NULL, "product_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e0584a3664156caa678765afadc" PRIMARY KEY ("user_id", "product_id"))',
    );
    await queryRunner.query(
      "CREATE TYPE \"public\".\"orders_status_enum\" AS ENUM('pending', 'paid', 'failed', 'refunded')",
    );
    await queryRunner.query(
      'CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "receipt_number" text NOT NULL, "buyer_id" text NOT NULL, "status" "public"."orders_status_enum" NOT NULL DEFAULT \'pending\', "subtotal_cents" integer NOT NULL, "discount_cents" integer NOT NULL DEFAULT \'0\', "total_cents" integer NOT NULL, "payment_provider" text NOT NULL DEFAULT \'demo\', "payment_ref" text, "payment_last4" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "paid_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_5b38c64ae5277b7f7c294721129" UNIQUE ("receipt_number"), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_5e90e93d0e036c3fadbaefa4d0" ON "orders"  ("buyer_id")',
    );
    await queryRunner.query(
      'CREATE TABLE "order_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "order_id" uuid NOT NULL, "product_id" uuid NOT NULL, "seller_id" text NOT NULL, "title" text NOT NULL, "unit_price_cents" integer NOT NULL, "list_price_cents" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_fd9d07d1f1457c1147418d6cbc" ON "order_items"  ("seller_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_9263386c35b6b242540f9493b0" ON "order_items"  ("product_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_145532db85752b29c57d2b7b1f" ON "order_items"  ("order_id")',
    );
    await queryRunner.query(
      'CREATE TABLE "reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "product_id" uuid NOT NULL, "user_id" text NOT NULL, "rating" integer NOT NULL, "title" text, "body" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "reviews_rating_check" CHECK (rating BETWEEN 1 AND 5), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "IDX_43968e5855f331f4f1355a3fb2" ON "reviews"  ("product_id", "user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_9482e9567d8dcc2bc615981ef4" ON "reviews"  ("product_id")',
    );
    await queryRunner.query(
      'CREATE TABLE "download_events" ("id" BIGSERIAL NOT NULL, "user_id" text NOT NULL, "product_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_9ce980188c138c79fc6c5214c74" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'ALTER TABLE "products" ADD CONSTRAINT "FK_425ee27c69d6b8adc5d6475dcfe" FOREIGN KEY ("seller_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "products" ADD CONSTRAINT "FK_9a5f6868c96e0069e699f33e124" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "wishlist_items" ADD CONSTRAINT "FK_549f44d8b756e2690deb099f83b" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "wishlist_items" ADD CONSTRAINT "FK_177397e044732e7e9c0215cd5b7" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" ADD CONSTRAINT "FK_5e90e93d0e036c3fadbaefa4d0a" FOREIGN KEY ("buyer_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "order_items" ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "order_items" ADD CONSTRAINT "FK_9263386c35b6b242540f9493b00" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "order_items" ADD CONSTRAINT "FK_fd9d07d1f1457c1147418d6cbc4" FOREIGN KEY ("seller_id") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "reviews" ADD CONSTRAINT "FK_728447781a30bc3fcfe5c2f1cdf" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "reviews" ADD CONSTRAINT "FK_9482e9567d8dcc2bc615981ef44" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "download_events" ADD CONSTRAINT "FK_29e346598395775b2197087996f" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "download_events" ADD CONSTRAINT "FK_812da0a7657fe28f5ed9de7fdbd" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await installSearchSupport(queryRunner);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      "download_events",
      "reviews",
      "order_items",
      "orders",
      "wishlist_items",
      "products",
      "categories",
      "profiles",
    ])
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}" CASCADE`);
    await queryRunner.query(
      'DROP TYPE IF EXISTS "public"."products_status_enum"',
    );
    await queryRunner.query(
      'DROP TYPE IF EXISTS "public"."orders_status_enum"',
    );
    await queryRunner.query("DROP FUNCTION IF EXISTS tags_to_text(TEXT[])");
  }
}
