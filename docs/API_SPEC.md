# API Specification (Problem 1)

Base path `/api/v1`. JSON with camelCase fields. Timestamps are ISO 8601 UTC. Request and response schemas use Zod (`src/lib/schemas` in the Fast Build single Next.js app; `packages/shared` and generated OpenAPI are deferred — see `docs/decisions/0001-fast-build-baseline.md`).

## Conventions
- Auth: session cookie. State-changing requests send `X-CSRF-Token`.
- Lists: `?limit=25&cursor=...` returns `{ "data": [], "nextCursor": null }`. Maximum limit 100.
- Single items: `{ "data": {} }`.
- Starting work returns `202`. `Idempotency-Key` is required on campaign start and import confirm.
- Updates to accounts and contacts send `updatedAt`; a stale value returns `409`.

## Errors
```json
{ "error": { "code": "VALIDATION_FAILED", "message": "Readable text",
  "details": [{ "field": "industry", "issue": "required" }], "requestId": "..." } }
```
Codes: `VALIDATION_FAILED` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` / `INVALID_STATE` 409, `RATE_LIMITED` 429, `PROVIDER_UNAVAILABLE` 503, `INTERNAL` 500.

## Endpoints
Roles: A admin, M manager, S sales rep.

| Method and path | Purpose | Roles |
|---|---|---|
| POST /auth/login, POST /auth/logout, GET /auth/me | Session and CSRF token | all |
| GET, POST /users; PATCH /users/:id | User management | A |
| GET, POST /campaigns | List, create | read all; write A M |
| GET, PATCH /campaigns/:id | Detail and progress; edit draft | read all; write A M |
| POST /campaigns/:id/start, /cancel | Run control | A M |
| POST /campaigns/:id/process | Process a small batch of pending jobs (`FOR UPDATE SKIP LOCKED`, Fast Build) | A M |
| GET /campaigns/:id/jobs, /accounts | Jobs, results | all |
| POST /jobs/:id/retry | Retry a failed job | A M |
| POST /campaigns/:id/imports | Upload CSV, get preview | A M |
| POST /imports/:id/confirm; GET /imports/:id | Process, report | A M |
| GET, POST /accounts; GET, PATCH /accounts/:id | Companies | all |
| POST /accounts/:id/facilities; PATCH /facilities/:id | Plants | all |
| POST /accounts/:id/contacts; PATCH /contacts/:id | People and roles | all |
| GET /accounts/:id/evidence; POST /accounts/:id/evidence | Read, add manual evidence | all |
| PATCH /evidence/:id | Accept or reject | all |
| POST /contacts/:id/verify | Queue verification | A M |
| GET /leads; GET /leads/:id | Prospect list and reasons | all |
| GET /plants | Plants ranked by suitability; filters `industry`, `state`, `band`, `minCoverage` | all |
| GET /facilities/:id/assessment | Factor breakdown with evidence | all |
| PATCH /leads/:id | Assign owner | A M |
| POST /leads/:id/reassess | Re-run rules | all |
| PUT, DELETE /leads/:id/override | Set or remove override | A M |
| GET /review-items | Review queue | all |
| POST /duplicates/:id/merge, /reject | Resolve | A M |
| POST /merges/:id/revert | Unmerge | A |
| GET, POST /suppressions | Do-not-contact | all |
| DELETE /suppressions/:id | Remove, audited | A |
| GET /dashboard/lead-intelligence | Counts | all |
| GET /providers/usage, /audit-events | Cost and audit | A M |
| GET /health, /ready (no /api/v1 prefix) | Probes | public |

There are no send, call or message endpoints.

`GET /leads` filters: `status`, `priority`, `industry`, `state`, `ownerId`, `campaignId`, `q`.

## Examples
`POST /campaigns`
```json
{ "name": "Pune auto components", "country": "IN", "industry": "automobile",
  "subIndustries": ["auto_components"], "states": ["Maharashtra"], "cities": ["Pune"],
  "keywords": ["CNC", "forging"], "sources": ["mock"],
  "contactTitles": ["Maintenance Head", "Plant Manager"], "enrichContacts": false,
  "maxCompanies": 50, "maxContactsPerAccount": 5, "maxProviderCalls": 200 }
```
`GET /campaigns/:id`
```json
{ "data": { "id": "uuid", "status": "running", "stopReason": null,
  "jobs": { "pending": 3, "running": 2, "succeeded": 20, "failed": 1 },
  "results": { "discovered": 34, "qualified": 8, "needsReview": 12,
    "incomplete": 10, "notFit": 4, "possibleDuplicates": 2 },
  "providerCallsUsed": 61, "maxProviderCalls": 200 } }
```
`GET /leads/:id`
```json
{ "data": { "id": "uuid", "account": { "id": "uuid", "displayName": "Example Forge (fixture)" },
  "qualificationStatus": "qualified", "priority": "B", "provisional": true,
  "assessments": {
    "companyFit": { "status": "qualified", "reasonCodes": ["ICP_MATCH"],
      "evidenceIds": ["uuid"], "missing": [], "ruleSetVersion": "v0" },
    "buyingIntent": { "status": "not_observed", "reasonCodes": [] },
    "dataConfidence": { "status": "high", "reasonCodes": ["OFFICIAL_SOURCE"] } },
  "contacts": [{ "id": "uuid", "jobTitle": "Maintenance Head", "relevance": "high",
    "emailStatus": "unknown", "suppressed": false }] } }
```

`GET /plants` item (latest assessment per plant):
```json
{ "facilityId": "uuid", "accountName": "Aravali Ispat Pvt Ltd", "leadId": "uuid",
  "suitability": { "score": 65, "rangeMax": 80, "coverage": 85, "band": "medium" },
  "factors": [{ "factor": "continuous_process", "state": "known", "points": 30, "evidenceIds": ["uuid"] },
              { "factor": "monitoring", "state": "unknown", "points": 0, "evidenceIds": [] }] }
```
(`factors` is shortened.)

## CSV columns
Required: `company_name`. Optional: `website, cin, industry, sub_industry, city, state, facility_name, facility_address, contact_name, job_title, email, phone, source_note, source_url`.
CSV values are unverified evidence until corroborated or accepted by a person.

## Problems 3–6 Shared Core Endpoints (M1)
All endpoints require session auth; state-changing endpoints require `X-CSRF-Token`.
- `GET /api/v1/policy`, `PUT /api/v1/policy` — read/update shared Autonomous/Copilot mode and `Asia/Kolkata` business hours.
- `GET /api/v1/pipeline-stages` — list ordered sample pipeline stages with `allowedNextKeys`.
- `GET /api/v1/opportunities`, `POST /api/v1/opportunities` — list deals; create deal from `leadId` or `accountId` (money stored as integer `amountPaise`).
- `GET /api/v1/opportunities/:id` — deal detail, stage history, activities, tasks, and `allowedNextStages`.
- `POST /api/v1/opportunities/:id/stage` — move stage only if in `allowedNextKeys` (`409 INVALID_STATE` otherwise); requires `reason` (≥ 3 chars).
- `GET /api/v1/accounts/:id/timeline` — unified timeline merging `activities` and existing `voice_calls` (phone transcript text omitted).
- `POST /api/v1/accounts/:id/activities` — add internal note or manual timeline activity.
- `GET /api/v1/tasks`, `POST /api/v1/tasks` — list and create Postgres-queued tasks.
- `POST /api/v1/tasks/:id/status` — mark task `completed` or `cancelled`.

## Problem 3: Conversations Endpoints (M2)
Authenticated unless noted; CSRF required on authenticated writes. Zero real emails or WhatsApp messages are sent (`mock_email`, `mock_whatsapp` only).
- `GET /api/v1/conversations?channel=&status=&q=` — search & filter inbox.
- `POST /api/v1/conversations` — create a conversation.
- `GET /api/v1/conversations/:id` — conversation thread, AI draft fields, and `whatsappWindowOpen`.
- `POST /api/v1/conversations/:id/inbound` — idempotent inbound ingestion (dedups on `idempotencyKey`, detects opt-out, escalates unsupported product questions).
- `POST /api/v1/conversations/:id/reply` — internal note or outbound mock reply (re-checks shared policy, 24h WhatsApp rule, Copilot draft gate, idempotencyKey).
- `POST /api/v1/conversations/:id/draft` — generate AI summary, objections, and reply draft (`CONVERSATION_LLM_MODE=mock|gemini`; never silently falls back).
- `POST /api/v1/conversations/:id/messages/:msgId/review` — approve (re-checks policy & 24h window) or reject pending Copilot draft.
- `POST /api/v1/conversations/:id/chat-link` — mint expiring public web-chat token (stores SHA-256 hash only).
- `GET /api/v1/public/chat/:token`, `POST /api/v1/public/chat/:token` — **public**, rate-limited (20 req/60 s), max 2000 chars, exposes only that chat's public messages (zero internal notes or CRM data).

## Problem 4: Follow-ups & Demos Endpoints (M3)
- `GET /api/v1/tasks/process` (Bearer `CRON_SECRET` for daily Vercel Hobby cron `0 4 * * *`, or session auth) & `POST /api/v1/tasks/process` (session + CSRF for **"Process due tasks"** button) — claims due tasks with `FOR UPDATE SKIP LOCKED`, enforces opt-out stop condition + shared policy, writes idempotent `task_deliveries`.
- `GET /api/v1/demos` — bookings, sample hosts, and next-7-day IST sample slots.
- `POST /api/v1/demos` — book slot (`409 CONFLICT` on concurrent double-booking), queues `demo_prep` reminder.
- `POST /api/v1/demos/:id/action` — `reschedule` (single transaction), `cancel` (cancels reminder), `complete`, or `missed` (auto-creates follow-up task).

## Problem 5: Quotes to Renewal Endpoints (M4)
- `GET /api/v1/catalogue` — sample catalogue products (`is_sample: true`).
- `GET/POST /api/v1/quotes` — list quotes; create quote v1 (unit prices strictly computed from catalogue; over-limit discount sets `pending_discount_approval`).
- `GET /api/v1/quotes/:id` — quote & immutable version history.
- `POST /api/v1/quotes/:id/revise` — create new immutable version (`currentVersion + 1`), invalidating older versions for acceptance.
- `POST /api/v1/quotes/:id/discount-review` — approve/reject over-limit discount.
- `POST /api/v1/quotes/:id/buyer-link` — mint expiring `/q/:token` link (blocked while discount approval is pending).
- `GET /api/v1/quotes/:id/pdf` — stream on-request PDF 1.4 generated from stored quote version.
- `GET/POST /api/v1/public/quotes/:token` — **public**, rate-limited buyer review (`accepted|rejected|changes_requested`; blocks outdated/expired/unapproved versions).
- `GET/POST /api/v1/orders` — list and create separate `buyer_pos` (`kind='buyer_po'`) and `sales_orders` (`kind='sales_order'`).
- `POST /api/v1/orders/:id/payments` — idempotent mock payment updating `paid_paise` and `payment_status` (`unpaid|partially_paid|paid`).
- `POST /api/v1/orders/:id/handoff` — hand off to delivery and idempotently create expansion (+90d) and renewal (+330d) tasks.

## Problem 6: Pipeline & Forecast Endpoints (M5)
- `GET /api/v1/pipeline` — stages, enriched deals (`weightedPaise`, `isStalled`, `stalledReasons`), and weighted forecast (`label: "rule-based estimate"`) by stage, owner, region, and month.
- `POST /api/v1/opportunities/:id/owner` — reassign owner with required reason; writes `opportunity_owner_history` + activity in one transaction.
- `GET /api/v1/dashboard/revenue` — unified counts across Leads, Calls, Replies, Demos, Orders, POs, Revenue (ordered/collected/outstanding paise), and weighted forecast.
