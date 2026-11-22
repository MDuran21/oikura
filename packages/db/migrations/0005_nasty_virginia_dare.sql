ALTER TABLE "product" ADD COLUMN "suggested_at" timestamp;--> statement-breakpoint
ALTER TABLE "product" DROP COLUMN "suggestion_dismissed_at";