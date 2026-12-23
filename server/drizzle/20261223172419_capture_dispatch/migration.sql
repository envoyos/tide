ALTER TABLE "captures" ADD COLUMN "dispatched_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "captures_stored_idx" ON "captures" ("dispatched_at") WHERE "status" = 'stored';