CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid,
	"contact_id" uuid,
	"opportunity_id" uuid,
	"channel" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"subject" text,
	"external_thread_id" text,
	"participant_name" text,
	"participant_address" text,
	"last_customer_message_at" timestamp with time zone,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ai_summary" text,
	"ai_objections" text[] DEFAULT '{}'::text[] NOT NULL,
	"ai_draft_reply" text,
	"ai_provider_used" text,
	"escalation_reason" text,
	"public_token_hash" text,
	"public_token_expires_at" timestamp with time zone,
	"is_mock" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_channel_check" CHECK ("conversations"."channel" IN ('email', 'whatsapp', 'web_chat')),
	CONSTRAINT "conversations_status_check" CHECK ("conversations"."status" IN ('open', 'pending_approval', 'escalated', 'closed', 'opted_out'))
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"direction" text NOT NULL,
	"channel" text NOT NULL,
	"message_kind" text DEFAULT 'free_form' NOT NULL,
	"sender_type" text NOT NULL,
	"sender_name" text,
	"body" text NOT NULL,
	"approval_status" text DEFAULT 'not_required' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"delivery_status" text DEFAULT 'received' NOT NULL,
	"provider" text NOT NULL,
	"external_message_id" text,
	"idempotency_key" text,
	"is_mock" boolean DEFAULT true NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_direction_check" CHECK ("messages"."direction" IN ('inbound', 'outbound', 'internal')),
	CONSTRAINT "messages_channel_check" CHECK ("messages"."channel" IN ('email', 'whatsapp', 'web_chat', 'internal')),
	CONSTRAINT "messages_kind_check" CHECK ("messages"."message_kind" IN ('free_form', 'template', 'note')),
	CONSTRAINT "messages_sender_check" CHECK ("messages"."sender_type" IN ('customer', 'agent', 'user', 'system')),
	CONSTRAINT "messages_approval_check" CHECK ("messages"."approval_status" IN ('not_required', 'pending_approval', 'approved', 'rejected')),
	CONSTRAINT "messages_delivery_check" CHECK ("messages"."delivery_status" IN ('draft', 'queued', 'mock_sent', 'received', 'blocked', 'delivered'))
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_account_idx" ON "conversations" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "conversations_status_idx" ON "conversations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "conversations_channel_idx" ON "conversations" USING btree ("channel");--> statement-breakpoint
CREATE INDEX "conversations_last_msg_idx" ON "conversations" USING btree ("last_message_at");--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_public_token_idx" ON "conversations" USING btree ("public_token_hash") WHERE "conversations"."public_token_hash" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "messages_conversation_created_idx" ON "messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_idempotency_idx" ON "messages" USING btree ("idempotency_key") WHERE "messages"."idempotency_key" IS NOT NULL;