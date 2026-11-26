CREATE TYPE "public"."ticket_status" AS ENUM('reading', 'review', 'applied', 'discarded');--> statement-breakpoint
CREATE TABLE "purchase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"finished_at" timestamp DEFAULT now() NOT NULL,
	"closed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "ticket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"purchase_id" uuid NOT NULL,
	"status" "ticket_status" DEFAULT 'reading' NOT NULL,
	"pages" jsonb NOT NULL,
	"job" jsonb,
	"job_started_at" timestamp,
	"error" jsonb,
	"items" jsonb,
	"review" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "list_item" ADD COLUMN "purchase_id" uuid;--> statement-breakpoint
-- Relleno: lo ya comprado pasa a pertenecer a compras. Cada grupo de líneas con la misma cesta y la misma
-- fecha de compra es una compra. Si ya estaba todo ordenado, la compra nace cerrada; si no, abierta.
INSERT INTO "purchase" ("id", "household_id", "store_id", "finished_at", "closed_at")
SELECT gen_random_uuid(), "household_id", "store_id", "purchased_at",
  CASE WHEN bool_and("sorted_at" IS NOT NULL) THEN max("sorted_at") ELSE NULL END
FROM "list_item"
WHERE "purchased_at" IS NOT NULL
GROUP BY "household_id", "store_id", "purchased_at";--> statement-breakpoint
UPDATE "list_item" AS li SET "purchase_id" = p."id"
FROM "purchase" AS p
WHERE li."purchased_at" IS NOT NULL
  AND p."household_id" = li."household_id"
  AND p."store_id" = li."store_id"
  AND p."finished_at" = li."purchased_at";--> statement-breakpoint
ALTER TABLE "purchase" ADD CONSTRAINT "purchase_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase" ADD CONSTRAINT "purchase_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_purchase_id_purchase_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."purchase"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchase_store_idx" ON "purchase" USING btree ("store_id");--> statement-breakpoint
CREATE INDEX "purchase_household_idx" ON "purchase" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_purchase_live_uq" ON "ticket" USING btree ("purchase_id") WHERE "ticket"."status" <> 'discarded';--> statement-breakpoint
ALTER TABLE "list_item" ADD CONSTRAINT "list_item_purchase_id_purchase_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."purchase"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "list_item_purchase_idx" ON "list_item" USING btree ("purchase_id");--> statement-breakpoint
ALTER TABLE "list_item" ADD CONSTRAINT "list_item_purchase_matches" CHECK (("list_item"."purchased_at" is null) = ("list_item"."purchase_id" is null));