CREATE TABLE "evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid,
	"facility_id" uuid,
	"contact_id" uuid,
	"field" text NOT NULL,
	"value" jsonb NOT NULL,
	"source_type" text NOT NULL,
	"source_url" text,
	"page_title" text,
	"excerpt" text,
	"directness" text NOT NULL,
	"confidence" text NOT NULL,
	"review_status" text DEFAULT 'unreviewed' NOT NULL,
	"review_reason" text,
	"observed_at" timestamp with time zone,
	"retrieved_at" timestamp with time zone NOT NULL,
	"source_record_id" uuid,
	"extraction_meta" jsonb,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evidence_exactly_one_target_check" CHECK (num_nonnulls("evidence"."account_id", "evidence"."facility_id", "evidence"."contact_id") = 1),
	CONSTRAINT "evidence_source_type_check" CHECK ("evidence"."source_type" IN ('official_website', 'government', 'association', 'b2b_provider', 'news', 'first_party', 'manual', 'other')),
	CONSTRAINT "evidence_directness_check" CHECK ("evidence"."directness" IN ('direct', 'inferred')),
	CONSTRAINT "evidence_confidence_check" CHECK ("evidence"."confidence" IN ('high', 'medium', 'low')),
	CONSTRAINT "evidence_review_status_check" CHECK ("evidence"."review_status" IN ('unreviewed', 'accepted', 'rejected', 'conflicting', 'stale'))
);
--> statement-breakpoint
CREATE TABLE "facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"name" text,
	"address" text,
	"city" text,
	"state" text,
	"country" text DEFAULT 'IN' NOT NULL,
	"activity" text,
	"status" text DEFAULT 'unknown' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "facilities_status_check" CHECK ("facilities"."status" IN ('operating', 'planned', 'closed', 'unknown'))
);
--> statement-breakpoint
CREATE TABLE "facility_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"facility_id" uuid NOT NULL,
	"asset_class" text NOT NULL,
	"quantity" integer,
	"evidence_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lead_id" uuid NOT NULL,
	"contact_id" uuid,
	"facility_id" uuid,
	"dimension" text NOT NULL,
	"status" text NOT NULL,
	"score" numeric,
	"coverage" numeric,
	"factor_breakdown" jsonb,
	"reason_codes" text[] DEFAULT '{}'::text[] NOT NULL,
	"evidence_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"missing" text[] DEFAULT '{}'::text[] NOT NULL,
	"rule_set_version" text NOT NULL,
	"assessed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lead_assessments_dimension_check" CHECK ("lead_assessments"."dimension" IN ('company_fit', 'buying_intent', 'contact_relevance', 'data_confidence', 'pdm_suitability'))
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"primary_contact_id" uuid,
	"facility_id" uuid,
	"campaign_id" uuid,
	"owner_id" uuid,
	"qualification_status" text NOT NULL,
	"priority" text NOT NULL,
	"override_status" text,
	"override_reason" text,
	"override_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leads_qualification_status_check" CHECK ("leads"."qualification_status" IN ('qualified', 'needs_review', 'not_fit', 'incomplete')),
	CONSTRAINT "leads_priority_check" CHECK ("leads"."priority" IN ('A', 'B', 'C', 'D')),
	CONSTRAINT "leads_override_status_check" CHECK ("leads"."override_status" IS NULL OR "leads"."override_status" IN ('qualified', 'needs_review', 'not_fit', 'incomplete'))
);
--> statement-breakpoint
CREATE TABLE "rule_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"config" jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facilities" ADD CONSTRAINT "facilities_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility_assets" ADD CONSTRAINT "facility_assets_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility_assets" ADD CONSTRAINT "facility_assets_evidence_id_evidence_id_fk" FOREIGN KEY ("evidence_id") REFERENCES "public"."evidence"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_assessments" ADD CONSTRAINT "lead_assessments_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_assessments" ADD CONSTRAINT "lead_assessments_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_campaign_id_discovery_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."discovery_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_override_by_users_id_fk" FOREIGN KEY ("override_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "evidence_account_idx" ON "evidence" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "evidence_facility_idx" ON "evidence" USING btree ("facility_id");--> statement-breakpoint
CREATE INDEX "evidence_field_idx" ON "evidence" USING btree ("field");--> statement-breakpoint
CREATE INDEX "facilities_account_idx" ON "facilities" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "facilities_state_city_idx" ON "facilities" USING btree ("state","city");--> statement-breakpoint
CREATE UNIQUE INDEX "facility_assets_unique_idx" ON "facility_assets" USING btree ("facility_id","asset_class");--> statement-breakpoint
CREATE INDEX "lead_assessments_dim_score_idx" ON "lead_assessments" USING btree ("dimension","score","assessed_at");--> statement-breakpoint
CREATE INDEX "lead_assessments_lead_dim_idx" ON "lead_assessments" USING btree ("lead_id","dimension","assessed_at");--> statement-breakpoint
CREATE INDEX "lead_assessments_facility_idx" ON "lead_assessments" USING btree ("facility_id");--> statement-breakpoint
CREATE UNIQUE INDEX "leads_account_idx" ON "leads" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "leads_status_priority_idx" ON "leads" USING btree ("qualification_status","priority");--> statement-breakpoint
CREATE UNIQUE INDEX "rule_sets_version_idx" ON "rule_sets" USING btree ("version");--> statement-breakpoint
CREATE UNIQUE INDEX "rule_sets_active_idx" ON "rule_sets" USING btree ("is_active") WHERE "rule_sets"."is_active" = true;