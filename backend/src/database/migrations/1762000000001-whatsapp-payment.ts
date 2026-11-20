import type { MigrationInterface, QueryRunner } from 'typeorm';

export class WhatsappPayment1762000000001 implements MigrationInterface {
  name = 'WhatsappPayment1762000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Add admin/ban fields to profiles
    await queryRunner.query(`ALTER TABLE "profiles" ADD "is_admin" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "profiles" ADD "ban_type" text`);
    await queryRunner.query(`ALTER TABLE "profiles" ADD "banned_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "profiles" ADD "ban_reason" text`);

    // Update orders status enum - add new values
    await queryRunner.query(`ALTER TYPE "public"."orders_status_enum" ADD VALUE IF NOT EXISTS 'pending_buyer'`);
    await queryRunner.query(`ALTER TYPE "public"."orders_status_enum" ADD VALUE IF NOT EXISTS 'pending_seller'`);
    await queryRunner.query(`ALTER TYPE "public"."orders_status_enum" ADD VALUE IF NOT EXISTS 'disputed'`);

    // Add payment proof fields to orders
    await queryRunner.query(`ALTER TABLE "orders" ADD "payment_proof_key" text`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "buyer_confirmed_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "seller_confirmed_at" TIMESTAMP WITH TIME ZONE`);

    // Create dispute_reports table
    await queryRunner.query(`
      CREATE TABLE "dispute_reports" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "order_id" uuid NOT NULL,
        "type" text NOT NULL,
        "reported_user_id" text NOT NULL,
        "reason" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        "resolution" text,
        CONSTRAINT "PK_dispute_reports" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_dispute_reports_order_id" ON "dispute_reports" ("order_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_dispute_reports_reported_user_id" ON "dispute_reports" ("reported_user_id")`);
    await queryRunner.query(`ALTER TABLE "dispute_reports" ADD CONSTRAINT "FK_dispute_reports_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "dispute_reports" ADD CONSTRAINT "FK_dispute_reports_reported_user" FOREIGN KEY ("reported_user_id") REFERENCES "profiles"("id") ON DELETE CASCADE`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "dispute_reports" CASCADE`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN IF EXISTS "seller_confirmed_at"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN IF EXISTS "buyer_confirmed_at"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN IF EXISTS "payment_proof_key"`);
    await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN IF EXISTS "ban_reason"`);
    await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN IF EXISTS "banned_at"`);
    await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN IF EXISTS "ban_type"`);
    await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN IF EXISTS "is_admin"`);
  }
}
