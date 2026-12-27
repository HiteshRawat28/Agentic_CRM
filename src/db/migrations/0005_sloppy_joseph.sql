CREATE TABLE "voice_agent_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"system_prompt" text NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voice_call_insights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"category" text NOT NULL,
	"note" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_call_insights_category_check" CHECK ("voice_call_insights"."category" IN ('machine', 'downtime', 'monitoring', 'maintenance_pain', 'next_step', 'other'))
);
--> statement-breakpoint
CREATE TABLE "voice_call_transcripts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_id" uuid NOT NULL,
	"speaker" text NOT NULL,
	"text" text NOT NULL,
	"sequence" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_call_transcripts_speaker_check" CHECK ("voice_call_transcripts"."speaker" IN ('user', 'assistant', 'system'))
);
--> statement-breakpoint
CREATE TABLE "voice_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"contact_name" text NOT NULL,
	"contact_name_normalized" text NOT NULL,
	"phone_e164" text,
	"channel" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"summary" text,
	"ended_reason" text,
	"provider" text NOT NULL,
	"external_call_sid" text,
	"turn_count" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_calls_channel_check" CHECK ("voice_calls"."channel" IN ('browser', 'phone')),
	CONSTRAINT "voice_calls_status_check" CHECK ("voice_calls"."status" IN ('active', 'completed', 'failed', 'opted_out', 'transfer_requested')),
	CONSTRAINT "voice_calls_provider_check" CHECK ("voice_calls"."provider" IN ('gemini_live', 'twilio_gather'))
);
--> statement-breakpoint
CREATE TABLE "voice_opt_outs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid,
	"contact_name_normalized" text,
	"phone_e164" text,
	"channel" text DEFAULT 'all' NOT NULL,
	"reason" text NOT NULL,
	"source_call_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_opt_outs_channel_check" CHECK ("voice_opt_outs"."channel" IN ('browser', 'phone', 'all')),
	CONSTRAINT "voice_opt_outs_target_check" CHECK ("voice_opt_outs"."phone_e164" IS NOT NULL OR ("voice_opt_outs"."account_id" IS NOT NULL AND "voice_opt_outs"."contact_name_normalized" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "voice_agent_settings" ADD CONSTRAINT "voice_agent_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_call_insights" ADD CONSTRAINT "voice_call_insights_call_id_voice_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."voice_calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_call_insights" ADD CONSTRAINT "voice_call_insights_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_call_transcripts" ADD CONSTRAINT "voice_call_transcripts_call_id_voice_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."voice_calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_calls" ADD CONSTRAINT "voice_calls_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_calls" ADD CONSTRAINT "voice_calls_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_opt_outs" ADD CONSTRAINT "voice_opt_outs_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_opt_outs" ADD CONSTRAINT "voice_opt_outs_source_call_id_voice_calls_id_fk" FOREIGN KEY ("source_call_id") REFERENCES "public"."voice_calls"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "voice_agent_settings_key_idx" ON "voice_agent_settings" USING btree ("key");--> statement-breakpoint
CREATE INDEX "voice_call_insights_call_idx" ON "voice_call_insights" USING btree ("call_id");--> statement-breakpoint
CREATE INDEX "voice_call_insights_account_idx" ON "voice_call_insights" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "voice_call_transcripts_call_seq_idx" ON "voice_call_transcripts" USING btree ("call_id","sequence");--> statement-breakpoint
CREATE INDEX "voice_calls_account_idx" ON "voice_calls" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "voice_calls_started_at_idx" ON "voice_calls" USING btree ("started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "voice_calls_external_sid_idx" ON "voice_calls" USING btree ("external_call_sid") WHERE "voice_calls"."external_call_sid" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "voice_opt_outs_account_contact_idx" ON "voice_opt_outs" USING btree ("account_id","contact_name_normalized");--> statement-breakpoint
CREATE INDEX "voice_opt_outs_phone_idx" ON "voice_opt_outs" USING btree ("phone_e164");