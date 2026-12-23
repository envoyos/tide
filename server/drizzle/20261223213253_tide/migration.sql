CREATE TABLE "account_captures" (
	"user_id" uuid,
	"account_id" uuid,
	"last_received_at" timestamp with time zone NOT NULL,
	CONSTRAINT "account_captures_pkey" PRIMARY KEY("user_id","account_id")
);
--> statement-breakpoint
CREATE TABLE "account_daily" (
	"user_id" uuid,
	"account_id" uuid,
	"day" timestamp with time zone,
	"metric" text,
	"verified" boolean,
	"count" integer NOT NULL,
	"reported_at" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "account_daily_pkey" PRIMARY KEY("user_id","account_id","day","metric","verified")
);
--> statement-breakpoint
CREATE TABLE "account_health_daily" (
	"user_id" uuid,
	"account_id" uuid,
	"day" text,
	"reach_median_7d" real,
	"reach_median_28d" real,
	"engagement_rate_7d" real,
	"followers_delta_7d" integer,
	"posts_7d" integer NOT NULL,
	"replies_7d" integer NOT NULL,
	"unfollows_7d" integer NOT NULL,
	"unfollows_weekly_avg_28d" real NOT NULL,
	"posts_last_3d" integer NOT NULL,
	"posts_today" integer NOT NULL,
	"last_capture_at" timestamp with time zone,
	"flags" jsonb NOT NULL,
	"explanation" text,
	"computed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "account_health_daily_pkey" PRIMARY KEY("user_id","account_id","day")
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"user_id" uuid,
	"id" uuid,
	"x_user_id" text,
	"handle" text NOT NULL,
	"colour" text NOT NULL,
	"role" text DEFAULT 'main' NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "accounts_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "actions" (
	"user_id" uuid,
	"account_id" uuid NOT NULL,
	"capture_id" uuid,
	"record" integer,
	"kind" text NOT NULL,
	"x_post_id" text,
	"x_user_id" text,
	"author_x_user_id" text,
	"text" text,
	"made_post_id" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "actions_pkey" PRIMARY KEY("user_id","capture_id","record")
);
--> statement-breakpoint
CREATE TABLE "audience_breakdown" (
	"user_id" uuid,
	"account_id" uuid,
	"day" timestamp with time zone,
	"dimension" text,
	"value" text,
	"metric" text,
	"count" integer NOT NULL,
	"reported_at" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "audience_breakdown_pkey" PRIMARY KEY("user_id","account_id","day","dimension","value","metric")
);
--> statement-breakpoint
CREATE TABLE "audience_hourly" (
	"user_id" uuid,
	"account_id" uuid,
	"hour" timestamp with time zone,
	"metric" text,
	"count" integer NOT NULL,
	"reported_at" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "audience_hourly_pkey" PRIMARY KEY("user_id","account_id","hour","metric")
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"user_id" uuid,
	"id" uuid,
	"kind" text NOT NULL,
	"summary" text NOT NULL,
	"from" text NOT NULL,
	"ip_hash" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "audit_events_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "browsing_sessions" (
	"user_id" uuid,
	"account_id" uuid,
	"capture_id" uuid,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone NOT NULL,
	"pages" integer NOT NULL,
	"read" integer NOT NULL,
	"engaged" integer NOT NULL,
	CONSTRAINT "browsing_sessions_pkey" PRIMARY KEY("user_id","capture_id","account_id","started_at")
);
--> statement-breakpoint
CREATE TABLE "capture_operations" (
	"user_id" uuid,
	"capture_id" uuid,
	"operation" text,
	"responses" integer NOT NULL,
	"items" integer DEFAULT 0 NOT NULL,
	"failures" integer NOT NULL,
	"first_failure" text,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "capture_operations_pkey" PRIMARY KEY("user_id","capture_id","operation")
);
--> statement-breakpoint
CREATE TABLE "captures" (
	"user_id" uuid,
	"id" uuid,
	"device_id" uuid NOT NULL,
	"batch_id" text NOT NULL,
	"extension" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"kept" integer NOT NULL,
	"dropped" integer NOT NULL,
	"refused" integer NOT NULL,
	"quarantined" integer DEFAULT 0 NOT NULL,
	"bytes" integer NOT NULL,
	"storage_key" text NOT NULL,
	"status" text NOT NULL,
	"parsed_at" timestamp with time zone,
	"parser_version" integer,
	"error" text,
	"attributed" boolean NOT NULL,
	"account_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"captured_from" timestamp with time zone,
	"captured_to" timestamp with time zone,
	"flags" text[] DEFAULT '{}'::text[] NOT NULL,
	"dispatched_at" timestamp with time zone,
	CONSTRAINT "captures_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "clicks" (
	"user_id" uuid,
	"account_id" uuid NOT NULL,
	"capture_id" uuid,
	"record" integer,
	"kind" text NOT NULL,
	"x_post_id" text,
	"handle" text,
	"href" text,
	"label" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "clicks_pkey" PRIMARY KEY("user_id","capture_id","record")
);
--> statement-breakpoint
CREATE TABLE "conversation_messages" (
	"user_id" uuid,
	"conversation_id" uuid,
	"id" uuid,
	"role" text NOT NULL,
	"parts" jsonb NOT NULL,
	"model" text,
	"usage" jsonb,
	"untrusted" boolean DEFAULT false NOT NULL,
	"interrupted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "conversation_messages_pkey" PRIMARY KEY("user_id","conversation_id","id")
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"user_id" uuid,
	"id" uuid,
	"surface" text NOT NULL,
	"account_id" uuid,
	"subject" jsonb,
	"intent" text,
	"title" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "conversations_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "cycles" (
	"user_id" uuid,
	"id" uuid,
	"trigger" text NOT NULL,
	"client" text NOT NULL,
	"device_id" uuid,
	"status" text NOT NULL,
	"since" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"summary" text,
	"counts" jsonb,
	CONSTRAINT "cycles_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "device_pairings" (
	"user_id" uuid,
	"id" uuid,
	"code_hash" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"scopes" text[] NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"device_id" uuid,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "device_pairings_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"user_id" uuid,
	"id" uuid,
	"name" text NOT NULL,
	"scopes" text[] NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"token_digest" text UNIQUE,
	"expires_at" timestamp with time zone NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "devices_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "draft_reviews" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"suggestion_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"view" jsonb NOT NULL,
	"media" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "experiments" (
	"user_id" uuid,
	"id" uuid,
	"account_id" uuid NOT NULL,
	"question" text NOT NULL,
	"variable" text NOT NULL,
	"arms" jsonb NOT NULL,
	"min_per_arm" integer NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"verdict" text,
	"lesson_id" uuid,
	CONSTRAINT "experiments_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "file_writes" (
	"key" text PRIMARY KEY,
	"attempt" uuid NOT NULL,
	"fingerprint" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "files" (
	"key" text PRIMARY KEY,
	"id" uuid NOT NULL,
	"sha256" text NOT NULL,
	"bytes" integer NOT NULL,
	"contentType" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"caller" text,
	"key" text,
	"hash" text NOT NULL,
	"status" integer,
	"content_type" text,
	"body" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY("caller","key")
);
--> statement-breakpoint
CREATE TABLE "interactions" (
	"user_id" uuid,
	"account_id" uuid,
	"x_user_id" text,
	"kind" text,
	"x_post_id" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "interactions_pkey" PRIMARY KEY("user_id","account_id","x_user_id","kind","x_post_id")
);
--> statement-breakpoint
CREATE TABLE "live_revisions" (
	"user_id" uuid PRIMARY KEY,
	"revision" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "memory" (
	"user_id" uuid,
	"id" uuid,
	"scope" text NOT NULL,
	"account_id" uuid,
	"x_user_id" text,
	"post_id" text,
	"kind" text NOT NULL,
	"field" text,
	"text" text NOT NULL,
	"data" jsonb,
	"status" text NOT NULL,
	"source" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"confidence" real,
	"seen_count" integer DEFAULT 1 NOT NULL,
	"author" jsonb NOT NULL,
	"supersedes" uuid,
	"retire_proposal" jsonb,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "memory_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "memory_events" (
	"user_id" uuid,
	"id" uuid,
	"memory_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"by" jsonb NOT NULL,
	"kind" text NOT NULL,
	"data" jsonb NOT NULL,
	CONSTRAINT "memory_events_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "morning_briefs" (
	"user_id" uuid,
	"day" text,
	"text" text NOT NULL,
	"model" text NOT NULL,
	"generated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "morning_briefs_pkey" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "notification_log" (
	"user_id" uuid,
	"key" text,
	"kind" text NOT NULL,
	"account_id" uuid,
	"day" text NOT NULL,
	"chat_id" text NOT NULL,
	"message_id" text,
	"dedupe" text,
	"preview" jsonb,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "notification_log_pkey" PRIMARY KEY("user_id","key")
);
--> statement-breakpoint
CREATE TABLE "parse_failures" (
	"user_id" uuid,
	"capture_id" uuid,
	"operation" text,
	"parser_version" integer NOT NULL,
	"count" integer NOT NULL,
	"samples" jsonb NOT NULL,
	"first_seen_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	CONSTRAINT "parse_failures_pkey" PRIMARY KEY("user_id","capture_id","operation")
);
--> statement-breakpoint
CREATE TABLE "people" (
	"user_id" uuid,
	"x_user_id" text,
	"handle" text NOT NULL,
	"profile" jsonb NOT NULL,
	"followers" integer GENERATED ALWAYS AS ((profile->>'followers')::int) STORED NOT NULL,
	"about" jsonb,
	"first_seen_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	"search" text GENERATED ALWAYS AS (lower(handle || E'\x1f' || coalesce(profile->>'name', '') || E'\x1f' || coalesce(profile->>'bio', ''))) STORED NOT NULL,
	CONSTRAINT "people_pkey" PRIMARY KEY("user_id","x_user_id")
);
--> statement-breakpoint
CREATE TABLE "people_snapshots" (
	"user_id" uuid,
	"x_user_id" text,
	"captured_at" timestamp with time zone,
	"handle" text NOT NULL,
	"name" text NOT NULL,
	"bio" text,
	"followers" integer NOT NULL,
	"following" integer NOT NULL,
	"posts" integer NOT NULL,
	CONSTRAINT "people_snapshots_pkey" PRIMARY KEY("user_id","x_user_id","captured_at")
);
--> statement-breakpoint
CREATE TABLE "people_stats" (
	"user_id" uuid,
	"account_id" uuid,
	"x_user_id" text,
	"their_replies_30d" integer DEFAULT 0 NOT NULL,
	"your_replies_30d" integer DEFAULT 0 NOT NULL,
	"their_mentions_30d" integer DEFAULT 0 NOT NULL,
	"their_likes_30d" integer DEFAULT 0 NOT NULL,
	"your_quotes_30d" integer DEFAULT 0 NOT NULL,
	"last_from_them_at" timestamp with time zone,
	"last_from_you_at" timestamp with time zone,
	"waiting_since" timestamp with time zone,
	"waiting_post_id" text,
	"done_at" timestamp with time zone,
	"computed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "people_stats_pkey" PRIMARY KEY("user_id","account_id","x_user_id")
);
--> statement-breakpoint
CREATE TABLE "post_analytics" (
	"user_id" uuid,
	"account_id" uuid,
	"x_post_id" text,
	"captured_at" timestamp with time zone,
	"impressions" integer NOT NULL,
	"metrics" jsonb NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "post_analytics_pkey" PRIMARY KEY("user_id","account_id","x_post_id","captured_at")
);
--> statement-breakpoint
CREATE TABLE "post_metrics" (
	"user_id" uuid,
	"x_post_id" text,
	"captured_at" timestamp with time zone,
	"views" integer,
	"likes" integer NOT NULL,
	"replies" integer NOT NULL,
	"reposts" integer NOT NULL,
	"quotes" integer NOT NULL,
	"bookmarks" integer NOT NULL,
	"unknown_counts" text[] DEFAULT '{}'::text[] NOT NULL,
	CONSTRAINT "post_metrics_pkey" PRIMARY KEY("user_id","x_post_id","captured_at")
);
--> statement-breakpoint
CREATE TABLE "post_states" (
	"user_id" uuid,
	"account_id" uuid,
	"x_post_id" text,
	"liked" boolean NOT NULL,
	"bookmarked" boolean NOT NULL,
	"reposted" boolean NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "post_states_pkey" PRIMARY KEY("user_id","account_id","x_post_id")
);
--> statement-breakpoint
CREATE TABLE "post_tags" (
	"user_id" uuid,
	"x_post_id" text,
	"hook" text NOT NULL,
	"format" text NOT NULL,
	"topics" jsonb NOT NULL,
	"length" text NOT NULL,
	"by" jsonb NOT NULL,
	"tagger_version" integer NOT NULL,
	"tagged_at" timestamp with time zone NOT NULL,
	CONSTRAINT "post_tags_pkey" PRIMARY KEY("user_id","x_post_id")
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"user_id" uuid,
	"x_post_id" text,
	"author_x_user_id" text NOT NULL,
	"post" jsonb NOT NULL,
	"text" text NOT NULL,
	"search" tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED,
	"created_at" timestamp with time zone NOT NULL,
	"first_seen_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "posts_pkey" PRIMARY KEY("user_id","x_post_id")
);
--> statement-breakpoint
CREATE TABLE "rebuilds" (
	"user_id" uuid,
	"id" uuid,
	"kind" text NOT NULL,
	"dry_run" boolean NOT NULL,
	"status" text NOT NULL,
	"selection" jsonb NOT NULL,
	"sample" text[] NOT NULL,
	"total" integer NOT NULL,
	"cursor_received_at" timestamp with time zone,
	"cursor_id" uuid,
	"done" integer NOT NULL,
	"failed" integer NOT NULL,
	"parser_version" integer NOT NULL,
	"report" jsonb,
	"device_id" uuid,
	"restore" jsonb,
	"error" text,
	"started_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "rebuilds_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "recommendations" (
	"user_id" uuid,
	"account_id" uuid,
	"capture_id" uuid,
	"x_user_id" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "recommendations_pkey" PRIMARY KEY("user_id","capture_id","account_id","x_user_id")
);
--> statement-breakpoint
CREATE TABLE "relationship_changes" (
	"user_id" uuid,
	"account_id" uuid,
	"x_user_id" text,
	"change" text,
	"at" timestamp with time zone,
	CONSTRAINT "relationship_changes_pkey" PRIMARY KEY("user_id","account_id","x_user_id","at","change")
);
--> statement-breakpoint
CREATE TABLE "relationship_history" (
	"user_id" uuid,
	"account_id" uuid,
	"x_user_id" text,
	"at" timestamp with time zone,
	"following" boolean NOT NULL,
	"followed_by" boolean NOT NULL,
	CONSTRAINT "relationship_history_pkey" PRIMARY KEY("user_id","account_id","x_user_id","at")
);
--> statement-breakpoint
CREATE TABLE "relationships" (
	"user_id" uuid,
	"account_id" uuid,
	"x_user_id" text,
	"following" boolean NOT NULL,
	"followed_by" boolean NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "relationships_pkey" PRIMARY KEY("user_id","account_id","x_user_id")
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"user_id" uuid,
	"id" uuid,
	"suggestion_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"wake_at" timestamp with time zone,
	"waits" integer DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reminders_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "reply_windows" (
	"user_id" uuid,
	"account_id" uuid,
	"post_id" text,
	"author_id" text NOT NULL,
	"seen_at" timestamp with time zone NOT NULL,
	"decision" text,
	"reason" text,
	"suggestion_id" uuid,
	"pinged_at" timestamp with time zone,
	CONSTRAINT "reply_windows_pkey" PRIMARY KEY("user_id","account_id","post_id")
);
--> statement-breakpoint
CREATE TABLE "searches" (
	"user_id" uuid,
	"account_id" uuid NOT NULL,
	"capture_id" uuid,
	"record" integer,
	"query" text NOT NULL,
	"product" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "searches_pkey" PRIMARY KEY("user_id","capture_id","record")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"user_id" uuid PRIMARY KEY,
	"time_zone" text NOT NULL,
	"quiet_from" text,
	"quiet_to" text,
	"notifications" jsonb,
	"capture_retention_days" integer,
	"agent" jsonb,
	"models" jsonb
);
--> statement-breakpoint
CREATE TABLE "sightings" (
	"user_id" uuid,
	"account_id" uuid NOT NULL,
	"capture_id" uuid,
	"record" integer,
	"x_post_id" text,
	"author_x_user_id" text NOT NULL,
	"surface" text NOT NULL,
	"position" integer NOT NULL,
	"promoted" boolean NOT NULL,
	"social_context" text,
	"served_at" timestamp with time zone NOT NULL,
	CONSTRAINT "sightings_pkey" PRIMARY KEY("user_id","capture_id","record","x_post_id")
);
--> statement-breakpoint
CREATE TABLE "stored_media" (
	"user_id" uuid,
	"id" uuid,
	"source" text NOT NULL,
	"x_post_id" text,
	"n" integer,
	"suggestion_id" uuid,
	"key" text NOT NULL,
	"content_type" text NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer,
	"height" integer,
	"source_url" text,
	"upload" text,
	"created_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "stored_media_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "suggestion_events" (
	"user_id" uuid,
	"id" uuid,
	"suggestion_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"by" jsonb NOT NULL,
	"kind" text NOT NULL,
	"data" jsonb NOT NULL,
	CONSTRAINT "suggestion_events_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "suggestions" (
	"user_id" uuid,
	"id" uuid,
	"account_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"draft" jsonb NOT NULL,
	"your_draft" jsonb,
	"why" text,
	"priority" text NOT NULL,
	"target_post_id" text,
	"target_author_id" text,
	"suggested_at" timestamp with time zone,
	"scheduled_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"posted_post_id" text,
	"posted_at" timestamp with time zone,
	"match" jsonb,
	"outcome" jsonb,
	"origin" jsonb NOT NULL,
	"last_note" text,
	"cycle_id" uuid,
	"conversation_id" uuid,
	"tags" jsonb,
	"links" jsonb,
	"experiment_id" uuid,
	"arm" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "suggestions_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "telegram_actions" (
	"user_id" uuid,
	"id" text,
	"action" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "telegram_actions_pkey" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "telegram_threads" (
	"user_id" uuid PRIMARY KEY,
	"link" uuid NOT NULL UNIQUE,
	"conversation_id" uuid
);
--> statement-breakpoint
CREATE TABLE "trends" (
	"user_id" uuid,
	"account_id" uuid,
	"capture_id" uuid,
	"name" text,
	"context" text,
	"promoted" boolean NOT NULL,
	"position" integer NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "trends_pkey" PRIMARY KEY("user_id","capture_id","account_id","name")
);
--> statement-breakpoint
CREATE TABLE "trial_workspaces" (
	"installation" uuid,
	"actor" uuid,
	"grant" uuid,
	"expires" bigint NOT NULL,
	"revision" integer NOT NULL,
	"drafts" jsonb NOT NULL,
	CONSTRAINT "trial_workspaces_pkey" PRIMARY KEY("installation","actor","grant")
);
--> statement-breakpoint
CREATE TABLE "unknown_operations" (
	"user_id" uuid,
	"capture_id" uuid,
	"record" integer,
	"operation" text NOT NULL,
	"method" text NOT NULL,
	"status" integer NOT NULL,
	"bytes" integer,
	"query_id" text,
	"variable_keys" text[] NOT NULL,
	"page_path" text NOT NULL,
	"page_kind" text,
	"seen_at" timestamp with time zone NOT NULL,
	CONSTRAINT "unknown_operations_pkey" PRIMARY KEY("user_id","capture_id","record")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY,
	"name" text NOT NULL,
	"preferences" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "video_daily" (
	"user_id" uuid,
	"account_id" uuid,
	"day" timestamp with time zone,
	"metric" text,
	"count" integer NOT NULL,
	"reported_at" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "video_daily_pkey" PRIMARY KEY("user_id","account_id","day","metric")
);
--> statement-breakpoint
CREATE TABLE "video_watches" (
	"user_id" uuid,
	"account_id" uuid,
	"capture_id" uuid,
	"x_post_id" text,
	"plays" integer NOT NULL,
	"furthest_s" real NOT NULL,
	"duration_s" real,
	"ended" boolean NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "video_watches_pkey" PRIMARY KEY("user_id","capture_id","account_id","x_post_id")
);
--> statement-breakpoint
CREATE TABLE "views" (
	"user_id" uuid,
	"account_id" uuid NOT NULL,
	"capture_id" uuid,
	"record" integer,
	"x_post_id" text,
	"author_x_user_id" text,
	"dwell_ms" integer NOT NULL,
	"page_url" text,
	"at" timestamp with time zone,
	CONSTRAINT "views_pkey" PRIMARY KEY("user_id","capture_id","record","x_post_id","at")
);
--> statement-breakpoint
CREATE TABLE "x_notifications" (
	"user_id" uuid,
	"account_id" uuid,
	"x_notification_id" text,
	"kind" text NOT NULL,
	"icon" text NOT NULL,
	"message" text NOT NULL,
	"url" text,
	"at" timestamp with time zone NOT NULL,
	"actor_ids" text[] NOT NULL,
	"post_ids" text[] NOT NULL,
	"seen_at" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"parser_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "x_notifications_pkey" PRIMARY KEY("user_id","account_id","x_notification_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_user_handle_active_idx" ON "accounts" ("user_id",lower("handle")) WHERE "archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_user_x_user_id_active_idx" ON "accounts" ("user_id","x_user_id") WHERE "archived_at" is null and "x_user_id" is not null;--> statement-breakpoint
CREATE INDEX "actions_user_account_at_idx" ON "actions" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "actions_user_post_idx" ON "actions" ("user_id","x_post_id");--> statement-breakpoint
CREATE INDEX "actions_user_person_idx" ON "actions" ("user_id","x_user_id");--> statement-breakpoint
CREATE INDEX "browsing_sessions_user_account_ended_idx" ON "browsing_sessions" ("user_id","account_id","ended_at");--> statement-breakpoint
CREATE UNIQUE INDEX "captures_user_batch_idx" ON "captures" ("user_id","batch_id");--> statement-breakpoint
CREATE INDEX "captures_user_received_idx" ON "captures" ("user_id","received_at");--> statement-breakpoint
CREATE INDEX "captures_account_ids_idx" ON "captures" USING gin ("account_ids");--> statement-breakpoint
CREATE INDEX "captures_stored_idx" ON "captures" ("dispatched_at") WHERE "status" = 'stored';--> statement-breakpoint
CREATE INDEX "captures_unattributed_idx" ON "captures" ("user_id") WHERE not "attributed" and "status" in ('parsed', 'partial');--> statement-breakpoint
CREATE INDEX "clicks_user_account_at_idx" ON "clicks" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "conversation_messages_user_conversation_created_idx" ON "conversation_messages" ("user_id","conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "conversations_user_updated_idx" ON "conversations" ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "cycles_user_started_idx" ON "cycles" ("user_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "cycles_user_running_idx" ON "cycles" ("user_id") WHERE "status" = 'running';--> statement-breakpoint
CREATE INDEX "draft_reviews_user_suggestion_idx" ON "draft_reviews" ("user_id","suggestion_id");--> statement-breakpoint
CREATE INDEX "draft_reviews_expires_idx" ON "draft_reviews" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "experiments_user_account_running_idx" ON "experiments" ("user_id","account_id") WHERE "status" = 'running';--> statement-breakpoint
CREATE INDEX "interactions_user_account_at_idx" ON "interactions" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "interactions_user_account_post_idx" ON "interactions" ("user_id","account_id","x_post_id");--> statement-breakpoint
CREATE INDEX "memory_user_scope_account_status_idx" ON "memory" ("user_id","scope","account_id","status");--> statement-breakpoint
CREATE INDEX "memory_user_person_idx" ON "memory" ("user_id","x_user_id") WHERE "scope" = 'person';--> statement-breakpoint
CREATE INDEX "memory_user_post_idx" ON "memory" ("user_id","post_id") WHERE "scope" = 'post';--> statement-breakpoint
CREATE UNIQUE INDEX "memory_user_brief_active_idx" ON "memory" ("user_id","account_id","field") WHERE "kind" = 'brief' and "status" = 'active';--> statement-breakpoint
CREATE INDEX "memory_expires_idx" ON "memory" ("expires_at");--> statement-breakpoint
CREATE INDEX "memory_status_updated_idx" ON "memory" ("status","updated_at");--> statement-breakpoint
CREATE INDEX "memory_events_user_memory_idx" ON "memory_events" ("user_id","memory_id","at");--> statement-breakpoint
CREATE INDEX "memory_events_user_at_idx" ON "memory_events" ("user_id","at");--> statement-breakpoint
CREATE INDEX "notification_log_user_day_idx" ON "notification_log" ("user_id","day");--> statement-breakpoint
CREATE INDEX "people_user_handle_idx" ON "people" ("user_id",lower("handle"));--> statement-breakpoint
CREATE INDEX "people_user_followers_idx" ON "people" ("user_id","x_user_id","followers");--> statement-breakpoint
CREATE INDEX "people_user_updated_idx" ON "people" ("user_id","updated_at","x_user_id");--> statement-breakpoint
CREATE INDEX "people_stats_user_account_waiting_idx" ON "people_stats" ("user_id","account_id","waiting_since") WHERE "waiting_since" is not null;--> statement-breakpoint
CREATE INDEX "people_stats_user_person_idx" ON "people_stats" ("user_id","x_user_id");--> statement-breakpoint
CREATE INDEX "post_analytics_user_post_idx" ON "post_analytics" ("user_id","x_post_id");--> statement-breakpoint
CREATE INDEX "post_analytics_user_account_captured_idx" ON "post_analytics" ("user_id","account_id","captured_at");--> statement-breakpoint
CREATE INDEX "post_metrics_user_captured_idx" ON "post_metrics" ("user_id","captured_at");--> statement-breakpoint
CREATE INDEX "post_states_bookmarked_idx" ON "post_states" ("user_id") WHERE "bookmarked";--> statement-breakpoint
CREATE INDEX "posts_user_author_created_idx" ON "posts" ("user_id","author_x_user_id","created_at");--> statement-breakpoint
CREATE INDEX "posts_user_created_idx" ON "posts" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "posts_search_idx" ON "posts" USING gin ("search");--> statement-breakpoint
CREATE INDEX "posts_user_conversation_idx" ON "posts" ("user_id",("post"->>'conversationId'));--> statement-breakpoint
CREATE INDEX "posts_user_reply_to_idx" ON "posts" ("user_id",("post"->'replyTo'->>'userId'),"created_at");--> statement-breakpoint
CREATE INDEX "posts_user_reply_post_idx" ON "posts" ("user_id",("post"->'replyTo'->>'postId'));--> statement-breakpoint
CREATE INDEX "posts_user_quote_of_idx" ON "posts" ("user_id",("post"->>'quoteOf'));--> statement-breakpoint
CREATE INDEX "posts_mentions_idx" ON "posts" USING gin (("post"->'entities'->'mentions'));--> statement-breakpoint
CREATE INDEX "rebuilds_user_started_idx" ON "rebuilds" ("user_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "rebuilds_user_running_idx" ON "rebuilds" ("user_id") WHERE "status" = 'running';--> statement-breakpoint
CREATE INDEX "relationship_changes_user_account_at_idx" ON "relationship_changes" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "relationship_history_user_person_idx" ON "relationship_history" ("user_id","x_user_id");--> statement-breakpoint
CREATE INDEX "reminders_user_suggestion_idx" ON "reminders" ("user_id","suggestion_id");--> statement-breakpoint
CREATE INDEX "reminders_status_at_idx" ON "reminders" ("status","at");--> statement-breakpoint
CREATE INDEX "reply_windows_user_pinged_idx" ON "reply_windows" ("user_id","pinged_at");--> statement-breakpoint
CREATE INDEX "reply_windows_pings_idx" ON "reply_windows" ("user_id","account_id") WHERE "decision" = 'ping';--> statement-breakpoint
CREATE INDEX "searches_user_account_at_idx" ON "searches" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "sightings_user_account_served_idx" ON "sightings" ("user_id","account_id","served_at");--> statement-breakpoint
CREATE INDEX "sightings_user_post_idx" ON "sightings" ("user_id","x_post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stored_media_user_post_n_idx" ON "stored_media" ("user_id","x_post_id","n");--> statement-breakpoint
CREATE INDEX "stored_media_user_suggestion_idx" ON "stored_media" ("user_id","suggestion_id");--> statement-breakpoint
CREATE INDEX "suggestion_events_user_at_idx" ON "suggestion_events" ("user_id","at");--> statement-breakpoint
CREATE INDEX "suggestion_events_user_suggestion_idx" ON "suggestion_events" ("user_id","suggestion_id","at");--> statement-breakpoint
CREATE INDEX "suggestions_user_account_status_priority_idx" ON "suggestions" ("user_id","account_id","status","priority");--> statement-breakpoint
CREATE INDEX "suggestions_user_account_created_idx" ON "suggestions" ("user_id","account_id","created_at");--> statement-breakpoint
CREATE INDEX "suggestions_user_target_idx" ON "suggestions" ("user_id","target_post_id");--> statement-breakpoint
CREATE INDEX "suggestions_user_posted_idx" ON "suggestions" ("user_id","posted_post_id");--> statement-breakpoint
CREATE INDEX "suggestions_status_expires_idx" ON "suggestions" ("status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "suggestions_user_account_open_target_idx" ON "suggestions" ("user_id","account_id","target_post_id") WHERE "status" in ('proposed', 'kept', 'scheduled') and "kind" in ('reply', 'mentionReply', 'quote');--> statement-breakpoint
CREATE INDEX "suggestions_user_cycle_idx" ON "suggestions" ("user_id","cycle_id");--> statement-breakpoint
CREATE INDEX "suggestions_user_experiment_idx" ON "suggestions" ("user_id","experiment_id");--> statement-breakpoint
CREATE INDEX "suggestions_user_repurposes_idx" ON "suggestions" ("user_id") WHERE "links" @> '[{"type":"repurposes"}]'::jsonb;--> statement-breakpoint
CREATE INDEX "telegram_actions_expires_idx" ON "telegram_actions" ("expires_at");--> statement-breakpoint
CREATE INDEX "trends_user_account_at_idx" ON "trends" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "trial_workspaces_expiry" ON "trial_workspaces" ("expires");--> statement-breakpoint
CREATE INDEX "unknown_operations_user_operation_idx" ON "unknown_operations" ("user_id","operation");--> statement-breakpoint
CREATE INDEX "unknown_operations_user_seen_idx" ON "unknown_operations" ("user_id","seen_at");--> statement-breakpoint
CREATE INDEX "video_watches_user_account_at_idx" ON "video_watches" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "views_user_account_at_idx" ON "views" ("user_id","account_id","at");--> statement-breakpoint
CREATE INDEX "views_user_post_idx" ON "views" ("user_id","x_post_id");--> statement-breakpoint
CREATE INDEX "views_user_account_author_at_idx" ON "views" ("user_id","account_id","author_x_user_id","at");--> statement-breakpoint
CREATE INDEX "x_notifications_user_account_at_idx" ON "x_notifications" ("user_id","account_id","at");--> statement-breakpoint
ALTER TABLE "account_captures" ADD CONSTRAINT "account_captures_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account_captures" ADD CONSTRAINT "account_captures_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account_daily" ADD CONSTRAINT "account_daily_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account_daily" ADD CONSTRAINT "account_daily_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account_health_daily" ADD CONSTRAINT "account_health_daily_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account_health_daily" ADD CONSTRAINT "account_health_daily_zwmBjUAVsFpL_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "actions" ADD CONSTRAINT "actions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "actions" ADD CONSTRAINT "actions_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "audience_breakdown" ADD CONSTRAINT "audience_breakdown_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "audience_breakdown" ADD CONSTRAINT "audience_breakdown_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "audience_hourly" ADD CONSTRAINT "audience_hourly_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "audience_hourly" ADD CONSTRAINT "audience_hourly_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "browsing_sessions" ADD CONSTRAINT "browsing_sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "browsing_sessions" ADD CONSTRAINT "browsing_sessions_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "capture_operations" ADD CONSTRAINT "capture_operations_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "capture_operations" ADD CONSTRAINT "capture_operations_user_id_capture_id_captures_user_id_id_fkey" FOREIGN KEY ("user_id","capture_id") REFERENCES "captures"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "captures" ADD CONSTRAINT "captures_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "clicks" ADD CONSTRAINT "clicks_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "clicks" ADD CONSTRAINT "clicks_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_zLRixrHMd8gH_fkey" FOREIGN KEY ("user_id","conversation_id") REFERENCES "conversations"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_pairings" ADD CONSTRAINT "device_pairings_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_pairings" ADD CONSTRAINT "device_pairings_user_id_device_id_devices_user_id_id_fkey" FOREIGN KEY ("user_id","device_id") REFERENCES "devices"("user_id","id");--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "draft_reviews" ADD CONSTRAINT "draft_reviews_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "draft_reviews" ADD CONSTRAINT "draft_reviews_user_id_suggestion_id_suggestions_user_id_id_fkey" FOREIGN KEY ("user_id","suggestion_id") REFERENCES "suggestions"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_user_id_lesson_id_memory_user_id_id_fkey" FOREIGN KEY ("user_id","lesson_id") REFERENCES "memory"("user_id","id");--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "live_revisions" ADD CONSTRAINT "live_revisions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "memory" ADD CONSTRAINT "memory_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "memory" ADD CONSTRAINT "memory_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "memory" ADD CONSTRAINT "memory_user_id_supersedes_memory_user_id_id_fkey" FOREIGN KEY ("user_id","supersedes") REFERENCES "memory"("user_id","id");--> statement-breakpoint
ALTER TABLE "memory_events" ADD CONSTRAINT "memory_events_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "memory_events" ADD CONSTRAINT "memory_events_user_id_memory_id_memory_user_id_id_fkey" FOREIGN KEY ("user_id","memory_id") REFERENCES "memory"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "morning_briefs" ADD CONSTRAINT "morning_briefs_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "notification_log" ADD CONSTRAINT "notification_log_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "notification_log" ADD CONSTRAINT "notification_log_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "parse_failures" ADD CONSTRAINT "parse_failures_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "parse_failures" ADD CONSTRAINT "parse_failures_user_id_capture_id_captures_user_id_id_fkey" FOREIGN KEY ("user_id","capture_id") REFERENCES "captures"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "people" ADD CONSTRAINT "people_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "people_snapshots" ADD CONSTRAINT "people_snapshots_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "people_snapshots" ADD CONSTRAINT "people_snapshots_qnchXTjga27J_fkey" FOREIGN KEY ("user_id","x_user_id") REFERENCES "people"("user_id","x_user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "people_stats" ADD CONSTRAINT "people_stats_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "people_stats" ADD CONSTRAINT "people_stats_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "people_stats" ADD CONSTRAINT "people_stats_user_id_x_user_id_people_user_id_x_user_id_fkey" FOREIGN KEY ("user_id","x_user_id") REFERENCES "people"("user_id","x_user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_analytics" ADD CONSTRAINT "post_analytics_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_analytics" ADD CONSTRAINT "post_analytics_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_metrics" ADD CONSTRAINT "post_metrics_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_metrics" ADD CONSTRAINT "post_metrics_user_id_x_post_id_posts_user_id_x_post_id_fkey" FOREIGN KEY ("user_id","x_post_id") REFERENCES "posts"("user_id","x_post_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_states" ADD CONSTRAINT "post_states_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_states" ADD CONSTRAINT "post_states_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_states" ADD CONSTRAINT "post_states_user_id_x_post_id_posts_user_id_x_post_id_fkey" FOREIGN KEY ("user_id","x_post_id") REFERENCES "posts"("user_id","x_post_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_tags" ADD CONSTRAINT "post_tags_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_tags" ADD CONSTRAINT "post_tags_user_id_x_post_id_posts_user_id_x_post_id_fkey" FOREIGN KEY ("user_id","x_post_id") REFERENCES "posts"("user_id","x_post_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rebuilds" ADD CONSTRAINT "rebuilds_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationship_changes" ADD CONSTRAINT "relationship_changes_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationship_changes" ADD CONSTRAINT "relationship_changes_FonqbJt4IgFJ_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationship_history" ADD CONSTRAINT "relationship_history_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationship_history" ADD CONSTRAINT "relationship_history_ahAs7cvQV2pW_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_user_id_x_user_id_people_user_id_x_user_id_fkey" FOREIGN KEY ("user_id","x_user_id") REFERENCES "people"("user_id","x_user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_suggestion_id_suggestions_user_id_id_fkey" FOREIGN KEY ("user_id","suggestion_id") REFERENCES "suggestions"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reply_windows" ADD CONSTRAINT "reply_windows_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reply_windows" ADD CONSTRAINT "reply_windows_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reply_windows" ADD CONSTRAINT "reply_windows_user_id_post_id_posts_user_id_x_post_id_fkey" FOREIGN KEY ("user_id","post_id") REFERENCES "posts"("user_id","x_post_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reply_windows" ADD CONSTRAINT "reply_windows_user_id_suggestion_id_suggestions_user_id_id_fkey" FOREIGN KEY ("user_id","suggestion_id") REFERENCES "suggestions"("user_id","id");--> statement-breakpoint
ALTER TABLE "searches" ADD CONSTRAINT "searches_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "searches" ADD CONSTRAINT "searches_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sightings" ADD CONSTRAINT "sightings_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sightings" ADD CONSTRAINT "sightings_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sightings" ADD CONSTRAINT "sightings_user_id_x_post_id_posts_user_id_x_post_id_fkey" FOREIGN KEY ("user_id","x_post_id") REFERENCES "posts"("user_id","x_post_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stored_media" ADD CONSTRAINT "stored_media_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "suggestion_events" ADD CONSTRAINT "suggestion_events_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "suggestion_events" ADD CONSTRAINT "suggestion_events_LdE5kSkYVOwP_fkey" FOREIGN KEY ("user_id","suggestion_id") REFERENCES "suggestions"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_user_id_cycle_id_cycles_user_id_id_fkey" FOREIGN KEY ("user_id","cycle_id") REFERENCES "cycles"("user_id","id");--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_ae3ynfHnN4He_fkey" FOREIGN KEY ("user_id","conversation_id") REFERENCES "conversations"("user_id","id");--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_user_id_experiment_id_experiments_user_id_id_fkey" FOREIGN KEY ("user_id","experiment_id") REFERENCES "experiments"("user_id","id");--> statement-breakpoint
ALTER TABLE "telegram_actions" ADD CONSTRAINT "telegram_actions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "telegram_threads" ADD CONSTRAINT "telegram_threads_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "telegram_threads" ADD CONSTRAINT "telegram_threads_ELd1Ic66LzQY_fkey" FOREIGN KEY ("user_id","conversation_id") REFERENCES "conversations"("user_id","id");--> statement-breakpoint
ALTER TABLE "trends" ADD CONSTRAINT "trends_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "trends" ADD CONSTRAINT "trends_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "unknown_operations" ADD CONSTRAINT "unknown_operations_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "unknown_operations" ADD CONSTRAINT "unknown_operations_user_id_capture_id_captures_user_id_id_fkey" FOREIGN KEY ("user_id","capture_id") REFERENCES "captures"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "video_daily" ADD CONSTRAINT "video_daily_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "video_daily" ADD CONSTRAINT "video_daily_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "video_watches" ADD CONSTRAINT "video_watches_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "video_watches" ADD CONSTRAINT "video_watches_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "views" ADD CONSTRAINT "views_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "views" ADD CONSTRAINT "views_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "x_notifications" ADD CONSTRAINT "x_notifications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "x_notifications" ADD CONSTRAINT "x_notifications_user_id_account_id_accounts_user_id_id_fkey" FOREIGN KEY ("user_id","account_id") REFERENCES "accounts"("user_id","id") ON DELETE CASCADE;