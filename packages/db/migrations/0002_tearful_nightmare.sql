CREATE TABLE "list_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"product_id" uuid,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"in_cart" boolean DEFAULT false NOT NULL,
	"purchased_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "list_item_quantity_positive" CHECK ("list_item"."quantity" > 0)
);
--> statement-breakpoint
DROP INDEX "product_store_on_list_idx";--> statement-breakpoint
ALTER TABLE "list_item" ADD CONSTRAINT "list_item_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_item" ADD CONSTRAINT "list_item_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_item" ADD CONSTRAINT "list_item_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "list_item_store_idx" ON "list_item" USING btree ("store_id");--> statement-breakpoint
CREATE UNIQUE INDEX "list_item_store_active_name_uq" ON "list_item" USING btree ("store_id","normalized_name") WHERE "list_item"."purchased_at" is null;--> statement-breakpoint
ALTER TABLE "product" DROP COLUMN "on_list";--> statement-breakpoint
ALTER TABLE "product" DROP COLUMN "list_quantity";--> statement-breakpoint
ALTER TABLE "product" DROP COLUMN "in_cart";