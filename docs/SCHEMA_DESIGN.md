# Schema Design (PostgreSQL)

This is the logical schema. Implement it in Drizzle with versioned migrations.

## Conventions
- Every table: `id uuid primary key default gen_random_uuid()`, `created_at` and `updated_at timestamptz not null default now()`.
- `?` marks a nullable column. Everything else is `not null`.
- Enums are `text` with check constraints.
- Unknown is `null` or an explicit `unknown` value, never 0.
- No hard delete of accounts or contacts by merge; use `merged_into_id`.

## Identity and audit
**users:** email (unique, lowercase), name, password_hash, role (`admin|manager|sales_rep`), is_active
**sessions:** user_id FK, token_hash (unique), expires_at
**audit_events:** actor_type (`user|system|agent`), actor_id?, action, entity_type, entity_id, changes jsonb? (append only)

## CRM core
**accounts:** legal_name?, display_name, normalized_name, domain?, cin?, industry (`steel|automobile|textile|other|unknown`), sub_industry?, source_industry_code?, hq_country?, hq_state?, hq_city?, operating_status (`active|inactive|unknown`), owner_id? FK users, merged_into_id? FK accounts

**facilities:** account_id FK, name?, address?, city?, state?, country default 'IN', activity?, status (`operating|planned|closed|unknown`)

**facility_assets:** facility_id FK, asset_class, quantity?, evidence_id? FK

**contacts:** full_name, normalized_name, email?, phone_e164?, phone_raw?, linkedin_url?, email_status (`unverified|valid|invalid|accept_all|webmail|disposable|unknown`), phone_status (`unverified|valid|invalid|unknown`), merged_into_id?

**account_contacts:** account_id FK, contact_id FK, facility_id? FK, job_title?, department?, seniority?, employment_status (`current|former|unknown`), observed_at, start_date?, end_date?, source_record_id?

**contact_verifications:** contact_id FK, channel (`email|phone`), value_checked, provider, result, raw_status?, checked_at (history, never overwritten)

## Discovery
**discovery_campaigns:** name, country default 'IN', industry, sub_industries text[], states text[], cities text[], keywords text[], employee_min?, employee_max?, contact_titles text[], enrich_contacts boolean, sources text[], max_companies, max_contacts_per_account, max_provider_calls, provider_calls_used default 0, status, stop_reason?, created_by FK, started_at?, finished_at?

**campaign_accounts:** campaign_id FK, account_id FK, source_record_id?, match_state (`new|linked|possible_duplicate`), outcome?

**discovery_jobs:** campaign_id FK, account_id? FK, job_type, provider?, idempotency_key, payload jsonb?, status (`pending|queued|running|retrying|succeeded|failed|cancelled`), attempts default 0, max_attempts default 5, next_run_at?, locked_at?, locked_by?, error_kind?, error_message?, started_at?, finished_at?

**imports:** campaign_id FK, filename, column_mapping jsonb, status, total_rows, accepted_rows, rejected_rows, error_report jsonb?

**source_records:** provider, record_type (`company|contact|page`), external_id, payload_hash, payload jsonb? (only if terms permit), normalized jsonb, source_url?, retrieved_at, campaign_id?, account_id?, contact_id?
For CSV and manual rows, external_id is a hash of the normalized row.

**provider_usage:** provider, operation, campaign_id?, job_id?, units?, request_id?, outcome, duration_ms

## Evidence and qualification
**evidence:** account_id?, facility_id?, contact_id?, field, value jsonb, source_type (`official_website|government|association|b2b_provider|news|first_party|manual|other`), source_url?, page_title?, excerpt?, directness (`direct|inferred`), confidence (`high|medium|low`), review_status (`unreviewed|accepted|rejected|conflicting|stale`), review_reason?, observed_at?, retrieved_at, source_record_id?, extraction_meta jsonb?, reviewed_by?, reviewed_at?

**rule_sets:** version (unique), config jsonb, is_active

**leads:** account_id FK, primary_contact_id?, facility_id?, campaign_id? (first discovery), owner_id?, qualification_status (`qualified|needs_review|not_fit|incomplete`), priority (`A|B|C|D`), override_status?, override_reason?, override_by?

**lead_assessments:** lead_id FK, contact_id?, facility_id?, dimension (`company_fit|buying_intent|contact_relevance|data_confidence|pdm_suitability`), status, score? numeric, coverage? numeric, factor_breakdown jsonb?, reason_codes text[], evidence_ids uuid[], missing text[], rule_set_version, assessed_at (append only)

## Review and safety
**possible_duplicates:** entity_type (`account|contact`), record_a_id, record_b_id, signals jsonb, similarity?, status (`open|merged|rejected`), review_reason?, reviewed_by?, reviewed_at?

**merge_events:** entity_type, survivor_id, merged_id, moved jsonb (every changed row and its old value), performed_by?, reverted_at?

**suppressions:** contact_id?, channel (`all|email|phone|whatsapp`), value_normalized?, reason, source, recorded_by?

## Constraints and indexes
```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE UNIQUE INDEX ON accounts (cin) WHERE cin IS NOT NULL AND merged_into_id IS NULL;
CREATE INDEX ON accounts (domain);
CREATE INDEX ON lead_assessments (dimension, score DESC, assessed_at DESC);
CREATE UNIQUE INDEX ON facility_assets (facility_id, asset_class);
CREATE INDEX ON accounts USING gin (normalized_name gin_trgm_ops);
CREATE INDEX ON contacts (email);
CREATE INDEX ON contacts (phone_e164);
CREATE UNIQUE INDEX ON account_contacts
  (account_id, contact_id, facility_id, job_title) NULLS NOT DISTINCT;
CREATE UNIQUE INDEX ON campaign_accounts (campaign_id, account_id);
CREATE UNIQUE INDEX ON discovery_jobs (idempotency_key);
CREATE UNIQUE INDEX ON source_records (provider, record_type, external_id, payload_hash);
CREATE UNIQUE INDEX ON leads (account_id);
CREATE UNIQUE INDEX ON rule_sets (is_active) WHERE is_active;
CREATE UNIQUE INDEX ON possible_duplicates
  (entity_type, LEAST(record_a_id, record_b_id), GREATEST(record_a_id, record_b_id));
ALTER TABLE evidence ADD CHECK (num_nonnulls(account_id, facility_id, contact_id) = 1);
```
`accounts.domain` is deliberately not unique: group companies can share a website.

## Relationships
```mermaid
erDiagram
  ACCOUNTS ||--o{ FACILITIES : has
  ACCOUNTS ||--o{ ACCOUNT_CONTACTS : has
  CONTACTS ||--o{ ACCOUNT_CONTACTS : has
  DISCOVERY_CAMPAIGNS ||--o{ CAMPAIGN_ACCOUNTS : finds
  ACCOUNTS ||--o{ CAMPAIGN_ACCOUNTS : appears_in
  DISCOVERY_CAMPAIGNS ||--o{ DISCOVERY_JOBS : runs
  ACCOUNTS ||--o| LEADS : becomes
  LEADS ||--o{ LEAD_ASSESSMENTS : assessed
  ACCOUNTS ||--o{ EVIDENCE : supported_by
  CONTACTS ||--o{ CONTACT_VERIFICATIONS : checked
```

## Deferred
conversations, messages, calls, tasks, meetings, opportunities, quotes, orders, payments.

## Problems 3–6 Shared Core (M1 — `0006_early_kree.sql`)
- `policy_settings`: singleton (`key='default'`), `mode` (`autonomous|copilot`), `business_hours_start`, `business_hours_end`, `business_days` (int[]), `timezone` (`Asia/Kolkata`), `require_approval_for_external`, `updated_by`.
- `pipeline_stages`: `key` (UNIQUE inline), `name`, `position`, `probability` (0–100), `is_won`, `is_lost`, `allowed_next_keys` (text[]), `is_sample` (default `true`, labelled `"sample, not approved by OSWAR Teck"`).
- `opportunities`: `account_id`, `lead_id`, `facility_id`, `primary_contact_id`, `owner_id`, `title`, `stage_key` FK → `pipeline_stages.key`, `amount_paise` (bigint, integer paise), `currency` (`INR`), `region`, `expected_close_date`, `next_action`, `next_action_due_at`, `lost_reason`, `last_activity_at`, `is_sample`.
- `opportunity_stage_history`: append-only stage transition log (`from_stage_key`, `to_stage_key`, `reason`, `changed_by`, `changed_by_type`).
- `activities`: unified account/deal timeline (`type`, `direction`, `summary`, `body`, `metadata`, `actor_type`, `occurred_at`). Existing `voice_calls` are merged dynamically on timeline read without duplicating records or exposing phone transcript text.
- `tasks`: PostgreSQL task queue claimed via `FOR UPDATE SKIP LOCKED` (`task_type`, `status`, `due_at`, `idempotency_key` partial unique, `attempts`, `max_attempts`, `locked_at`, `locked_by`, `last_error`, `completed_at`).

## Problem 3: Conversations & Inbox (M2 — `0007_whole_smiling_tiger.sql`)
- `conversations`: `account_id`, `contact_id`, `opportunity_id`, `channel` (`email|whatsapp|web_chat`), `status` (`open|pending_approval|escalated|closed|opted_out`), `subject`, `participant_name`, `participant_address`, `last_customer_message_at` (used to enforce the 24h WhatsApp free-form rule), `last_message_at`, `ai_summary`, `ai_objections`, `ai_draft_reply`, `ai_provider_used`, `escalation_reason`, `public_token_hash` (partial unique SHA-256 hash — raw token never stored), `public_token_expires_at`, `is_mock`.
- `messages`: `conversation_id`, `direction` (`inbound|outbound|internal`), `channel`, `message_kind` (`free_form|template|note`), `sender_type`, `sender_name`, `body`, `approval_status` (`not_required|pending_approval|approved|rejected`), `approved_by`, `approved_at`, `delivery_status` (`draft|queued|mock_sent|received|blocked|delivered`), `provider` (`mock_email|mock_whatsapp|web_chat|internal`), `external_message_id`, `idempotency_key` (partial unique), `is_mock`, `metadata`.

## Problem 4: Follow-ups & Mock Calendar Demos (M3 — `0008_living_strong_guy.sql`)
- `demo_bookings`: `account_id`, `opportunity_id`, `contact_id`, `host_key`, `host_name`, `slot_start_utc`, `slot_end_utc`, `status` (`booked|rescheduled|cancelled|completed|missed`), `meeting_title`, `mock_meeting_url`, `rescheduled_from_id`, `notes`, `follow_up_task_id`. **Partial unique index** `(host_key, slot_start_utc) WHERE status = 'booked'` prevents double-booking atomically.
- `task_deliveries`: `task_id`, `idempotency_key` (inline UNIQUE), `channel`, `status` (`mock_sent|cancelled_opt_out|blocked_policy|completed`), `detail`. Guarantees running the task processor twice sends at most once.

## Problem 5: Quotes, POs, Orders, Payments & Renewals (M4 — `0009_complex_fabian_cortez.sql`)
- `catalogue_products`: `sku` (UNIQUE), `name`, `unit_price_paise` (bigint), `max_discount_pct`, `tax_rate_pct`, `is_sample`.
- `quotes`: `quote_number` (UNIQUE), `account_id`, `opportunity_id`, `current_version`, `status`.
- `quote_versions`: immutable snapshots (`version_number`, `line_items` jsonb, `subtotal_paise`, `discount_paise`, `tax_paise`, `total_paise`, `requires_discount_approval`, `discount_approval_status`, `valid_until`, hashed `buyer_token_hash`, `buyer_decision`).
- `buyer_pos`: separate record for customer purchase orders (`po_number`, `quote_id`, `quote_version_id`, `amount_paise`, `status`).
- `sales_orders`: separate internal order record (`order_number` UNIQUE, `quote_version_id`, optional `buyer_po_id`, `total_paise`, `paid_paise`, `payment_status`, `delivery_status`, `renewal_due_at`).
- `payments`: mock payment ledger (`idempotency_key` UNIQUE, `amount_paise`, `method`, `status`, `reference`, `is_mock`).

## Problem 6: Pipeline Owner History (M5 — `0010_low_la_nuit.sql`)
- `opportunity_owner_history`: `opportunity_id`, `from_owner_id`, `to_owner_id`, `reason`, `changed_by`, `created_at`.
