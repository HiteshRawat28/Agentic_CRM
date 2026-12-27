CREATE TABLE "demo_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"opportunity_id" uuid,
	"contact_id" uuid,
	"host_key" text NOT NULL,
	"host_name" text NOT NULL,
	"slot_start_utc" timestamp with time zone NOT NULL,
	"slot_end_utc" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'booked' NOT NULL,
	"meeting_title" text NOT NULL,
	"mock_meeting_url" text NOT NULL,
	"rescheduled_from_id" uuid,
	"notes" text,
	"follow_up_task_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_bookings_status_check" CHECK ("demo_bookings"."status" IN ('booked', 'rescheduled', 'cancelled', 'completed', 'missed'))
);
--> statement-breakpoint
CREATE TABLE "task_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_deliveries_idem_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "task_deliveries_status_check" CHECK ("task_deliveries"."status" IN ('mock_sent', 'cancelled_opt_out', 'blocked_policy', 'completed'))
);
--> statement-breakpoint
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_follow_up_task_id_tasks_id_fk" FOREIGN KEY ("follow_up_task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_deliveries" ADD CONSTRAINT "task_deliveries_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "demo_bookings_active_slot_idx" ON "demo_bookings" USING btree ("host_key","slot_start_utc") WHERE "demo_bookings"."status" = 'booked';--> statement-breakpoint
CREATE INDEX "demo_bookings_account_idx" ON "demo_bookings" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "demo_bookings_slot_idx" ON "demo_bookings" USING btree ("slot_start_utc");--> statement-breakpoint
CREATE INDEX "task_deliveries_task_idx" ON "task_deliveries" USING btree ("task_id");