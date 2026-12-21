import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "orders" ADD COLUMN "partner_order_key" varchar;
  ALTER TABLE "orders" ADD COLUMN "partner_request_hash" varchar;
  CREATE UNIQUE INDEX "orders_partner_order_key_idx" ON "orders" USING btree ("partner_order_key");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "orders_partner_order_key_idx";
  ALTER TABLE "orders" DROP COLUMN "partner_order_key";
  ALTER TABLE "orders" DROP COLUMN "partner_request_hash";`)
}
