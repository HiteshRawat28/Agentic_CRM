# Flows

## 1. End-to-end discovery
```mermaid
flowchart TD
  A[Create campaign] --> B[Validate filters and limits]
  B --> C[Discover companies or import CSV]
  C --> D[Save source records]
  D --> E[Normalize]
  E --> F{Duplicate?}
  F -->|exact| G[Link to existing account]
  F -->|possible| H[Create separately and queue review]
  F -->|no| I[Create account]
  G --> J[Research and evidence]
  H --> J
  I --> J
  J --> K[Assess company]
  K -->|qualified or needs_review| L[Find decision-makers]
  K -->|not_fit or incomplete| Q[Show with reasons]
  L --> M[Enrich selected contacts]
  M --> N[Verify contact points]
  N --> O[Assess contacts and lead]
  O --> Q
```
No step sends outreach.

## 2. Campaign states
```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> queued: start
  queued --> running
  running --> completed
  running --> completed_with_errors
  running --> failed
  queued --> cancelled
  running --> cancelled
```
`failed` means no useful result was produced. A campaign is finished only when no job is pending or running. Cancelling stops new jobs; an in-flight call may still finish and is saved.

## 3. Job states
`pending -> queued -> running -> succeeded`, or `running -> retrying -> running`, ending in `failed` or `cancelled`.

## 4. Deduplication
Check in this order:

| Check | Result |
|---|---|
| Same CIN | Auto-link |
| Both have different CINs | Not an auto-link; send to review if otherwise similar |
| Same domain and similar name | Auto-link |
| Same domain, different name (possible group company) | Review |
| Same normalized name and same state and city | Review |
| Trigram similarity at or above 0.55 (tunable), at least one record has no domain, and cities are not known to differ | Review |
| Otherwise | New account |

"Similar name" means equal normalized names, or similarity at or above 0.8 (tunable).
Name similarity alone never merges. Concurrent workers take a PostgreSQL advisory lock on the CIN, domain and name keys (in sorted order) before match-and-insert.

Contacts: same email links automatically only if the names are compatible. Role mailboxes (info@, sales@) never identify a person. A shared phone alone goes to review.

## 5. Qualification (rule set v0)
Company Fit, first matching rule wins:

| Order | Condition | Status | Reason code |
|---|---|---|---|
| 1 | Evidence shows only trader, dealer or retailer | not_fit | NO_MANUFACTURING |
| 2 | Evidence shows facilities only outside India | not_fit | NO_INDIA_FACILITY |
| 3 | Material evidence conflicts | needs_review | EVIDENCE_CONFLICT |
| 4 | No manufacturing evidence | incomplete | MANUFACTURING_UNKNOWN |
| 5 | No India facility evidence | incomplete | FACILITY_UNKNOWN |
| 6 | Sub-industry unknown | needs_review | SUBINDUSTRY_UNKNOWN |
| 7 | Fabrication, small processor or garment unit | needs_review | SCALE_REVIEW |
| 8 | Manufacturing has no direct evidence from an official or government source | needs_review | WEAK_EVIDENCE |
| 9 | Otherwise (target sub-industry, direct evidence from official or government source) | qualified | ICP_MATCH |

Rejected or stale evidence does not count.
`qualified` means "a manufacturer in the target profile". How well a plant suits predictive maintenance is ranked separately (section 6). Real compatibility needs a site survey, and the UI must say this.

- **Intent:** `observed` only with a dated, sourced signal. Public expansion news is a `timing_signal`, not intent. `not_observed` if checked and nothing was found; `unknown` if not checked.
- **Contact relevance:** high for maintenance, reliability, plant, factory, works and engineering heads or managers; medium for operations, production, MD, CEO, owner; contextual for procurement; unknown without a current role.
- **Data confidence:** high for recent official evidence with no conflict; medium for one reputable or provider source; low for old, inferred or conflicting; unknown with no evidence.
- **Priority:** A = qualified + observed intent. B = qualified, no intent. C = needs_review + observed intent. D = everything else. Low confidence caps priority at D.

Company fit stays a status, not a number.

## 6. Predictive-maintenance suitability (per plant)
Weights are a [PROPOSED] starting point, stored in `rule_sets.config`, not validated by sales results.

| Factor | Weight | Scoring |
|---|---|---|
| Critical machinery (motors, pumps, fans, compressors, gearboxes, spindles, presses, furnaces) | 35 | 3 or more asset classes 35; 2 give 25; 1 gives 15 |
| Continuous or downtime-sensitive process | 30 | Yes 30, no 0 |
| Scale (employees at site) | 15 | 500+ 15; 200-499 10; under 200 5 |
| Monitoring readiness (PLC, SCADA, sensors) | 10 | Present 10 |
| Maintenance pain signal | 10 | Present 10 |

- A factor with no evidence is **unknown**: it adds no points and lowers `coverage` (the share of weight that is known). Absence of a statement is not a "no".
- Show as: score 65, range 65-80, coverage 85%. The range top is score plus unknown weight.
- Inferred evidence earns half. Rejected or stale evidence earns nothing.
- Band: coverage under 50 is `insufficient_data`; otherwise high 70+, medium 45-69, low below 45.
- Rank plants by score, then coverage. Do not score `not_fit` or `incomplete` companies, or items with unresolved conflicts.
- Typical machinery for a sub-industry may be shown as a hint labelled unverified. It never scores.

## 7. Human review
```mermaid
flowchart LR
  I[Item in queue] --> T{Type}
  T -->|duplicate| M[Merge or keep separate with reason]
  T -->|evidence| E[Accept or reject with reason]
  T -->|qualification| O[Override with a required reason]
  M --> R[Reassess]
  E --> R
  O --> A[Audit]
  R --> A
```
Every review decision (duplicate resolution, evidence accept/reject, qualification override) requires a reason and is written to `audit_events`. An override is kept across automatic reassessment until removed. New conflicting evidence reopens the item.

## 8. CSV import
Upload, map columns, preview with row errors, confirm, process in the background, download the error report. Valid rows continue when others fail. Re-uploading the same rows creates nothing new.

## 9. Provider failure
```mermaid
sequenceDiagram
  participant W as Worker
  participant P as Provider
  participant DB as PostgreSQL
  W->>P: request
  P-->>W: 429 with retry-after
  W->>DB: job = retrying
  W->>P: retry after delay
  alt success
    W->>DB: save results, job = succeeded
  else attempts exhausted
    W->>DB: job = failed with error kind, existing records unchanged
  end
```

## 10. Problems 3–6 Shared Core: Policy, Deals & Timeline (M1)
- **Shared outbound policy (`src/server/modules/policy/service.ts`):** re-checked before every outbound action across voice, messaging, follow-ups, and quotes.
  1. `internal_note` is always allowed.
  2. Active opt-out (`voice_opt_outs`) always blocks (`opt_out_active`).
  3. Outside `Asia/Kolkata` business hours blocks outbound call/email/WhatsApp (`outside_business_hours`).
  4. `copilot` mode blocks unapproved customer-facing actions (`copilot_approval_required`).
- **Stage transitions (`src/server/modules/core/service.ts`):** creating a deal and moving stages each write the `opportunities` update, `opportunity_stage_history` row, and `activities` row inside **one PostgreSQL transaction**. Only transitions listed in `pipeline_stages.allowed_next_keys` are permitted, and every transition requires a reason.
- **Unified timeline:** merges stored `activities` with existing `voice_calls` (linking to `/calls/[id]` while never exposing phone transcript text).
- **Task queue:** `tasks` rows are claimed atomically via `FOR UPDATE SKIP LOCKED` (no Redis/BullMQ).

## 11. Problem 3: Conversations, Guardrails & Copilot Gate (M2)
- **Idempotent inbound ingestion:** duplicate `idempotencyKey` events return `{ duplicate: true }` and create no extra message.
- **Opt-out detection:** inbound opt-out phrases insert into `voice_opt_outs` (`channel='all'`) and mark the conversation `opted_out`.
- **Unsupported product escalation:** questions on price, discount, accuracy/SLA, machine/PLC compatibility, or timelines mark the conversation `escalated` and create an `approval` task.
- **24-hour WhatsApp rule:** free-form outbound WhatsApp replies are rejected (`409`) if `now - last_customer_message_at > 24h`; approved templates bypass the free-form window.
- **Copilot mode:** unapproved outbound replies save as `pending_approval` (`delivery_status='draft'`) without calling mock adapters. Policy and 24h window are re-checked again at approval time.
- **Public web chat:** `/chat/[token]` uses a SHA-256 hashed, 72h expiring token with sliding-window rate limiting and exposes zero internal notes or CRM records.

## 12. Problem 4: Follow-ups, Stop Conditions & Mock Calendar (M3)
- **Scheduling (Vercel Hobby compatible):** one daily cron (`vercel.json` `0 4 * * *` = 09:30 IST), plus **"Process due tasks"** button and 15 s auto-polling on `/tasks`.
- **At-most-once delivery:** `task_deliveries.idempotency_key` (`task_exec_<taskId>`) prevents duplicate sends even if the processor runs twice concurrently.
- **Stop condition:** opt-out (from voice `recordOptOut`, inbox opt-out detection, or task run check) cancels all pending/queued follow-up/callback/reminder/demo-prep/renewal/expansion tasks for that account.
- **Atomic demo booking:** partial unique index on `(host_key, slot_start_utc) WHERE status = 'booked'` prevents double-booking under race conditions.
- **Missed demo:** marking a demo `missed` idempotently creates a `follow_up` task due +2 h.

## 13. Problem 5: Quotes to Renewal (M4)
- **Server-only pricing:** caller/LLM-supplied prices are stripped by Zod; totals are calculated deterministically in integer paise from `catalogue_products`.
- **Over-limit discount gate:** any line exceeding `max_discount_pct` moves the quote to `pending_discount_approval`, creates an `approval` task, and blocks sharing or ordering until approved.
- **Immutable versions & buyer review:** revising creates a new `quote_versions` row and bumps `current_version`. Public `/q/[token]` refuses to accept outdated or expired versions (`409`).
- **Separate PO & Sales Order:** `buyer_pos` and `sales_orders` are distinct records.
- **Mock & partial payments:** `recordMockPayment` is idempotent and accurately sets `unpaid` / `partially_paid` / `paid`.
- **Delivery handoff:** sets `delivery_status='handed_off'` and idempotently schedules expansion (+90 d) and renewal (+330 d) tasks.

## 14. Problem 6: Pipeline & Weighted Forecast (M5)
- **Rule-based stage advancement:** `resolveRuleTargetStage` maps explicit events (`demo_booked`, `quote_created`, `buyer_accepted`, `order_paid`) to allowed transitions only.
- **Stalled deal flags:** open deals are flagged if missing `next_action`, overdue `next_action_due_at`, or `> 7` days since `last_activity_at`.
- **Weighted forecast:** deterministic integer-paise calculation (`Math.round(amountPaise * probability / 100)`) grouped by stage, owner, region, and close month, always labelled `"rule-based estimate"`.
