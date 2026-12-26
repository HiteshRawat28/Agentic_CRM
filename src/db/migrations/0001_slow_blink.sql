CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legal_name" text,
	"display_name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"domain" text,
	"cin" text,
	"industry" text DEFAULT 'unknown' NOT NULL,
	"sub_industry" text,
	"source_industry_code" text,
	"hq_country" text,
	"hq_state" text,
	"hq_city" text,
	"operating_status" text DEFAULT 'unknown' NOT NULL,
	"owner_id" uuid,
	"merged_into_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_industry_check" CHECK ("accounts"."industry" IN ('steel', 'automobile', 'textile', 'other', 'unknown')),
	CONSTRAINT "accounts_operating_status_check" CHECK ("accounts"."operating_status" IN ('active', 'inactive', 'unknown'))
);
--> statement-breakpoint
CREATE TABLE "campaign_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"source_record_id" uuid,
	"match_state" text NOT NULL,
	"outcome" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_accounts_match_state_check" CHECK ("campaign_accounts"."match_state" IN ('new', 'linked', 'possible_duplicate'))
);
--> statement-breakpoint
CREATE TABLE "discovery_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"country" text DEFAULT 'IN' NOT NULL,
	"industry" text NOT NULL,
	"sub_industries" text[] DEFAULT '{}'::text[] NOT NULL,
	"states" text[] DEFAULT '{}'::text[] NOT NULL,
	"cities" text[] DEFAULT '{}'::text[] NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"employee_min" integer,
	"employee_max" integer,
	"contact_titles" text[] DEFAULT '{}'::text[] NOT NULL,
	"enrich_contacts" boolean DEFAULT false NOT NULL,
	"sources" text[] DEFAULT ARRAY['mock']::text[] NOT NULL,
	"max_companies" integer DEFAULT 50 NOT NULL,
	"max_contacts_per_account" integer DEFAULT 5 NOT NULL,
	"max_provider_calls" integer DEFAULT 200 NOT NULL,
	"provider_calls_used" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"stop_reason" text,
	"created_by" uuid NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "discovery_campaigns_industry_check" CHECK ("discovery_campaigns"."industry" IN ('steel', 'automobile', 'textile')),
	CONSTRAINT "discovery_campaigns_status_check" CHECK ("discovery_campaigns"."status" IN ('draft', 'queued', 'running', 'completed', 'completed_with_errors', 'failed', 'cancelled')),
	CONSTRAINT "discovery_campaigns_max_companies_check" CHECK ("discovery_campaigns"."max_companies" > 0),
	CONSTRAINT "discovery_campaigns_max_calls_check" CHECK ("discovery_campaigns"."max_provider_calls" > 0)
);
--> statement-breakpoint
CREATE TABLE "discovery_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"account_id" uuid,
	"job_type" text NOT NULL,
	"provider" text,
	"idempotency_key" text NOT NULL,
	"payload" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"next_run_at" timestamp with time zone,
	"locked_at" timestamp with time zone,
	"locked_by" text,
	"error_kind" text,
	"error_message" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "discovery_jobs_status_check" CHECK ("discovery_jobs"."status" IN ('pending', 'queued', 'running', 'retrying', 'succeeded', 'failed', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "possible_duplicates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" text NOT NULL,
	"record_a_id" uuid NOT NULL,
	"record_b_id" uuid NOT NULL,
	"signals" jsonb NOT NULL,
	"similarity" numeric,
	"status" text DEFAULT 'open' NOT NULL,
	"review_reason" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "possible_duplicates_entity_type_check" CHECK ("possible_duplicates"."entity_type" IN ('account', 'contact')),
	CONSTRAINT "possible_duplicates_status_check" CHECK ("possible_duplicates"."status" IN ('open', 'merged', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "provider_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"operation" text NOT NULL,
	"campaign_id" uuid,
	"job_id" uuid,
	"units" integer,
	"request_id" text,
	"outcome" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"record_type" text NOT NULL,
	"external_id" text NOT NULL,
	"payload_hash" text NOT NULL,
	"payload" jsonb,
	"normalized" jsonb NOT NULL,
	"source_url" text,
	"retrieved_at" timestamp with time zone NOT NULL,
	"campaign_id" uuid,
	"account_id" uuid,
	"contact_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "source_records_record_type_check" CHECK ("source_records"."record_type" IN ('company', 'contact', 'page'))
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_accounts" ADD CONSTRAINT "campaign_accounts_campaign_id_discovery_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."discovery_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_accounts" ADD CONSTRAINT "campaign_accounts_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_accounts" ADD CONSTRAINT "campaign_accounts_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_campaigns" ADD CONSTRAINT "discovery_campaigns_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_jobs" ADD CONSTRAINT "discovery_jobs_campaign_id_discovery_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."discovery_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_jobs" ADD CONSTRAINT "discovery_jobs_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "possible_duplicates" ADD CONSTRAINT "possible_duplicates_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_usage" ADD CONSTRAINT "provider_usage_campaign_id_discovery_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."discovery_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_usage" ADD CONSTRAINT "provider_usage_job_id_discovery_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."discovery_jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_campaign_id_discovery_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."discovery_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_cin_unique_idx" ON "accounts" USING btree ("cin") WHERE "accounts"."cin" IS NOT NULL AND "accounts"."merged_into_id" IS NULL;--> statement-breakpoint
CREATE INDEX "accounts_domain_idx" ON "accounts" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "accounts_normalized_name_trgm_idx" ON "accounts" USING gin ("normalized_name" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_accounts_unique_idx" ON "campaign_accounts" USING btree ("campaign_id","account_id");--> statement-breakpoint
CREATE INDEX "discovery_campaigns_status_idx" ON "discovery_campaigns" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "discovery_jobs_idempotency_idx" ON "discovery_jobs" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "discovery_jobs_claim_idx" ON "discovery_jobs" USING btree ("campaign_id","status","next_run_at");--> statement-breakpoint
CREATE UNIQUE INDEX "possible_duplicates_pair_idx" ON "possible_duplicates" USING btree ("entity_type",LEAST("record_a_id", "record_b_id"),GREATEST("record_a_id", "record_b_id"));--> statement-breakpoint
CREATE INDEX "provider_usage_campaign_idx" ON "provider_usage" USING btree ("campaign_id");--> statement-breakpoint
CREATE UNIQUE INDEX "source_records_dedup_idx" ON "source_records" USING btree ("provider","record_type","external_id","payload_hash");--> statement-breakpoint
CREATE INDEX "source_records_provider_ext_idx" ON "source_records" USING btree ("provider","record_type","external_id");--> statement-breakpoint
CREATE INDEX "source_records_account_idx" ON "source_records" USING btree ("account_id");