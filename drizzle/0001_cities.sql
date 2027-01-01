ALTER TABLE "fields" DROP CONSTRAINT "fields_type_check";--> statement-breakpoint
ALTER TABLE "fields" ADD COLUMN "city" text DEFAULT 'tacna' NOT NULL;--> statement-breakpoint
ALTER TABLE "fields" ADD CONSTRAINT "fields_city_check" CHECK ("fields"."city" in ('tacna', 'lima'));--> statement-breakpoint
ALTER TABLE "fields" ADD CONSTRAINT "fields_type_check" CHECK ("fields"."type" in ('futbol-6', 'futbol-7', 'futbol-8', 'futbol-9', 'futbol-11'));