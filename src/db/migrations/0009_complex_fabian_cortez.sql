CREATE TABLE "buyer_pos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"quote_id" uuid NOT NULL,
	"quote_version_id" uuid NOT NULL,
	"po_number" text NOT NULL,
	"amount_paise" bigint NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"notes" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "buyer_pos_amount_check" CHECK ("buyer_pos"."amount_paise" >= 0),
	CONSTRAINT "buyer_pos_status_check" CHECK ("buyer_pos"."status" IN ('received', 'verified', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "catalogue_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"unit_label" text DEFAULT 'unit' NOT NULL,
	"unit_price_paise" bigint NOT NULL,
	"max_discount_pct" integer DEFAULT 10 NOT NULL,
	"tax_rate_pct" integer DEFAULT 18 NOT NULL,
	"is_sample" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalogue_products_sku_unique" UNIQUE("sku"),
	CONSTRAINT "catalogue_price_check" CHECK ("catalogue_products"."unit_price_paise" >= 0),
	CONSTRAINT "catalogue_discount_check" CHECK ("catalogue_products"."max_discount_pct" >= 0 AND "catalogue_products"."max_discount_pct" <= 100)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sales_order_id" uuid NOT NULL,
	"amount_paise" bigint NOT NULL,
	"method" text DEFAULT 'mock_neft' NOT NULL,
	"status" text DEFAULT 'mock_succeeded' NOT NULL,
	"reference" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"is_mock" boolean DEFAULT true NOT NULL,
	"paid_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_idem_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "payments_amount_check" CHECK ("payments"."amount_paise" > 0),
	CONSTRAINT "payments_method_check" CHECK ("payments"."method" IN ('mock_neft', 'mock_upi', 'mock_card')),
	CONSTRAINT "payments_status_check" CHECK ("payments"."status" IN ('mock_succeeded', 'mock_failed'))
);
--> statement-breakpoint
CREATE TABLE "quote_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quote_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"line_items" jsonb NOT NULL,
	"subtotal_paise" bigint NOT NULL,
	"discount_paise" bigint NOT NULL,
	"tax_paise" bigint NOT NULL,
	"total_paise" bigint NOT NULL,
	"max_discount_pct_applied" integer DEFAULT 0 NOT NULL,
	"requires_discount_approval" boolean DEFAULT false NOT NULL,
	"discount_approval_status" text DEFAULT 'not_required' NOT NULL,
	"discount_approved_by" uuid,
	"discount_approved_at" timestamp with time zone,
	"valid_until" timestamp with time zone NOT NULL,
	"buyer_token_hash" text,
	"buyer_decision" text,
	"buyer_decision_note" text,
	"buyer_decided_at" timestamp with time zone,
	"notes" text,
	"is_sample" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_versions_discount_approval_check" CHECK ("quote_versions"."discount_approval_status" IN ('not_required', 'pending_approval', 'approved', 'rejected')),
	CONSTRAINT "quote_versions_buyer_decision_check" CHECK ("quote_versions"."buyer_decision" IS NULL OR "quote_versions"."buyer_decision" IN ('accepted', 'rejected', 'changes_requested'))
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"opportunity_id" uuid,
	"quote_number" text NOT NULL,
	"current_version" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quotes_number_unique" UNIQUE("quote_number"),
	CONSTRAINT "quotes_status_check" CHECK ("quotes"."status" IN ('draft', 'pending_discount_approval', 'sent_mock', 'changes_requested', 'accepted', 'rejected', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "sales_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"opportunity_id" uuid,
	"quote_id" uuid NOT NULL,
	"quote_version_id" uuid NOT NULL,
	"buyer_po_id" uuid,
	"order_number" text NOT NULL,
	"total_paise" bigint NOT NULL,
	"paid_paise" bigint DEFAULT 0 NOT NULL,
	"payment_status" text DEFAULT 'unpaid' NOT NULL,
	"delivery_status" text DEFAULT 'pending_handoff' NOT NULL,
	"handed_off_at" timestamp with time zone,
	"renewal_due_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_orders_number_unique" UNIQUE("order_number"),
	CONSTRAINT "sales_orders_payment_status_check" CHECK ("sales_orders"."payment_status" IN ('unpaid', 'partially_paid', 'paid')),
	CONSTRAINT "sales_orders_delivery_status_check" CHECK ("sales_orders"."delivery_status" IN ('pending_handoff', 'handed_off', 'live'))
);
--> statement-breakpoint
ALTER TABLE "buyer_pos" ADD CONSTRAINT "buyer_pos_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buyer_pos" ADD CONSTRAINT "buyer_pos_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buyer_pos" ADD CONSTRAINT "buyer_pos_quote_version_id_quote_versions_id_fk" FOREIGN KEY ("quote_version_id") REFERENCES "public"."quote_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_sales_order_id_sales_orders_id_fk" FOREIGN KEY ("sales_order_id") REFERENCES "public"."sales_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_discount_approved_by_users_id_fk" FOREIGN KEY ("discount_approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_quote_version_id_quote_versions_id_fk" FOREIGN KEY ("quote_version_id") REFERENCES "public"."quote_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_buyer_po_id_buyer_pos_id_fk" FOREIGN KEY ("buyer_po_id") REFERENCES "public"."buyer_pos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "buyer_pos_account_idx" ON "buyer_pos" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "payments_order_idx" ON "payments" USING btree ("sales_order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "quote_versions_quote_ver_idx" ON "quote_versions" USING btree ("quote_id","version_number");--> statement-breakpoint
CREATE UNIQUE INDEX "quote_versions_token_idx" ON "quote_versions" USING btree ("buyer_token_hash") WHERE "quote_versions"."buyer_token_hash" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "quotes_account_idx" ON "quotes" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "sales_orders_account_idx" ON "sales_orders" USING btree ("account_id");