import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_site_settings_seasonal_theme" AS ENUM('none', 'christmas');
  CREATE TYPE "public"."enum_site_settings_christmas_options_snow_intensity" AS ENUM('low', 'medium', 'high');
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"seasonal_theme" "enum_site_settings_seasonal_theme" DEFAULT 'none' NOT NULL,
  	"christmas_options_enable_snow" boolean DEFAULT true,
  	"christmas_options_snow_intensity" "enum_site_settings_christmas_options_snow_intensity" DEFAULT 'medium',
  	"christmas_options_logo_santa_hat" boolean DEFAULT true,
  	"promo_banner_enabled" boolean DEFAULT false,
  	"promo_banner_badge" varchar DEFAULT 'XMAS SALE',
  	"promo_banner_message" varchar,
  	"promo_banner_voucher_code" varchar,
  	"promo_banner_cta_label" varchar,
  	"promo_banner_cta_href" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "site_settings" CASCADE;
  DROP TYPE "public"."enum_site_settings_seasonal_theme";
  DROP TYPE "public"."enum_site_settings_christmas_options_snow_intensity";`)
}
