# Problems 3 to 6: build plan

This file overrides `docs/problems_3_to_6_research_and_implementation.md` wherever they differ.
Use the research only for business background. The repository and `PROGRESS.md` describe what exists.

## 1. Corrections
| Research says | Do this instead |
|---|---|
| NestJS backend | Next.js route handlers and `src/server/modules/*` (no Next.js imports in modules) |
| Redis, BullMQ | A Postgres `tasks` table claimed with `FOR UPDATE SKIP LOCKED`, as campaign jobs already are |
| WebSocket gateway, Socket.IO | Polling |
| Existing policy engine, activities, tasks, opportunities | Do not assume they exist. Inspect, then create only what is missing |
| Transactional outbox and relay | Write the change, stage history and activity in one database transaction |
| Private object storage, attachments | None. Generate quote PDFs on request from stored quote versions |
| Gmail, Microsoft, WhatsApp, calendar, e-sign, payment integrations | Mock adapters only, visibly labelled |
| FullCalendar, Kanban libraries | Simple list and week views and columns with a stage selector |
| Automatic scheduling | Vercel Hobby cron runs at most once a day. Add a "Process due tasks" button, poll while the tasks page is open, and one daily cron |

## 2. Rules
- Free tiers only. No new paid service.
- No real email, WhatsApp message, payment or e-signature. Real calls follow the existing voice decision and allowlist.
- The LLM drafts and extracts. Code decides permissions, prices, stages and forecasts.
- One small policy service shared with voice: mode, opt-out, business hours, approval. Re-check just before every outbound action.
- Autonomous is the default mode; Copilot needs approval for customer-facing actions.
- Money is integer paise. Times are UTC with `Asia/Kolkata` for display.
- Products, prices, discount limits, tax rates, stages and probabilities are demo settings, labelled "sample, not approved by OSWAR Teck".
- If the Gemini quota fails, show the error. A mock LLM mode is chosen by setting, never silently.
- Every action with an external effect has an idempotency key.
- Keep buyer purchase orders and sales orders as separate records.
- Public pages (web chat, quote review) need rate limits, input limits and unguessable expiring tokens, and expose no other CRM data.

## 3. Milestones
After each: migration applied, typecheck, lint, test and build pass, `PROGRESS.md` updated, `SCHEMA_DESIGN.md`, `API_SPEC.md` and `FLOWS.md` extended, commit.

### M0: Inspect
Report what exists for Problems 1 and 2 and what is missing. Accounts, contacts and leads are required below; build missing Problem 1 parts first as `BUILD_NOW.md` describes.
**Done when:** gap list reported.

### M1: Shared core
`activities`, `tasks`, `opportunities`, `pipeline_stages`, `opportunity_stage_history`, policy service, account timeline including existing calls.
**Done when:** a deal can be created from a lead, moved only through allowed stages, and seen on the timeline.

### M2: Problem 3, conversations
`conversations`, `messages`, internal notes; inbox with filters; mock email and WhatsApp; own web chat page; AI summary, objections and reply draft; escalation; opt-out detection; search.
**Done when:** duplicate inbound events create one message; free-form WhatsApp is refused more than 24 hours after the customer's last message; Copilot sends nothing unapproved; unsupported product questions escalate.

### M3: Problem 4, follow-ups and demos
Callback and reminder tasks, stop conditions, mock calendar, book, reschedule, cancel, missed.
**Done when:** two bookings of one slot cannot both succeed; opt-out cancels pending tasks; running the processor twice sends once; a missed demo creates a follow-up.

### M4: Problem 5, quotes to renewal
Sample catalogue, price and discount rules, immutable quote versions, PDF, buyer review page (accept, reject, request changes), buyer PO, sales order, mock payments, delivery handoff, renewal and expansion tasks.
**Done when:** the model cannot set a price; an over-limit discount waits for approval; an outdated or expired version cannot be accepted; partial payment is shown correctly.

### M5: Problem 6, pipeline and forecast
Pipeline columns and table, owner history, next action on every open deal, rule-based stalled flags, weighted forecast by owner, region and month, dashboard with leads, calls, replies, demos, orders and revenue.
**Done when:** events move stages by rule only; totals match a hand-worked test; the forecast is labelled "rule-based estimate".

### M6: Demo pass
Seed data, one end-to-end story (lead, call, message, demo, quote, order, payment, pipeline), demo guide, list of mocked parts.
**Done when:** the story runs on the deployed site from a fresh seed.

## 4. Open questions for OSWAR Teck
Mailbox provider, WhatsApp number, demo hosts and hours, catalogue and prices, discount approvers, tax setup, what "send a purchase order" means, sales stages, regions.
