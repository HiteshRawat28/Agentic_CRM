# 0005 — Problems 3 to 6 Approved in Scope with Mock Providers

**Date:** 2026-12-27  
**Status:** Accepted  
**Branch:** `problems-3-6` (keeps deployed `main` stable until approved to merge)  
**Authoritative plan:** [docs/PHASES_PROBLEMS_3_6.md](../PHASES_PROBLEMS_3_6.md) (overrides `docs/problems_3_to_6_research_and_implementation.md` wherever they differ)

## Decision
Problems 3 to 6 (conversations/inbox, follow-ups/demos, quotes-to-renewal, pipeline/forecast) are now **in scope** inside this single Next.js + Drizzle + Neon PostgreSQL app using **free tiers only** and **mock providers**, built milestone by milestone (`M0` → `M6`).

## Stack & Architecture Overrides (per `PHASES_PROBLEMS_3_6.md`)
- **Backend:** Next.js Route Handlers + pure business logic in `src/server/modules/<name>` (no Next.js imports). No NestJS.
- **Background work:** PostgreSQL `tasks` table claimed with `FOR UPDATE SKIP LOCKED` (same pattern as `discovery_jobs`), processed via **"Process due tasks"** button, polling while the tasks page is open, and at most one daily Vercel Hobby cron. No Redis/BullMQ.
- **Realtime:** Polling only. No WebSocket/Socket.IO gateway.
- **Transactions:** Write state changes, stage history, and activities in a single PostgreSQL transaction. No transactional outbox/relay service.
- **Documents:** Generate quote PDFs on request from stored immutable quote versions. No object storage.
- **External integrations:** **Mock adapters only**, visibly labelled in UI (`mock_email`, `mock_whatsapp`, `mock_calendar`, `mock_payments`, `mock_esign`). No real email, WhatsApp, payment, or e-signature. Real phone calls continue to follow Decision `0004` (`DEMO_CALL_ALLOWLIST`).
- **UI libraries:** Simple list/week views and column/table views with a stage selector (no FullCalendar or Kanban drag libraries).

## Key Rules Enforced Across M1–M6
- **Money & time:** Integer **paise** for all money; **UTC** stored in DB with `Asia/Kolkata` display.
- **AI boundaries:** LLM drafts/extracts only. Deterministic code decides permissions, prices, discounts, tax, stages, and weighted forecasts.
- **Policy service:** One shared policy module used across outbound channels and voice (mode, opt-out, business hours, approval), re-checked just before every outbound action. Default mode is **Autonomous**; **Copilot** requires approval for customer-facing actions.
- **LLM failure honesty:** If Gemini quota fails, surface the error visibly. Mock LLM mode is chosen explicitly by setting, never silently.
- **Idempotency:** Every action with an external effect uses an idempotency key.
- **Order separation:** Buyer purchase orders (`buyer_pos`) and sales orders (`sales_orders`) are separate records.
- **Public routes:** Web chat and quote review pages use rate limits, input limits, and unguessable expiring tokens, exposing no other CRM data.
- **Sample labelling:** Products, prices, discount limits, tax rates, stages, and probabilities are visibly labelled `"sample, not approved by OSWAR Teck"`.
- **Database safety:** If `main` and `problems-3-6` share one Neon database, ask the user before applying any new migration.

## Milestones
- `M0`: Inspect & gap list (no migrations).
- `M1`: Shared core (`activities`, `tasks`, `opportunities`, `pipeline_stages`, `opportunity_stage_history`, policy service, account timeline including existing calls).
- `M2`: Problem 3 — conversations, inbox, mock email/WhatsApp, public web chat, AI summary/objections/draft, escalation, opt-out detection, search.
- `M3`: Problem 4 — follow-up/callback/reminder tasks, stop conditions, mock calendar, book/reschedule/cancel/missed.
- `M4`: Problem 5 — sample catalogue, pricing/discount rules, immutable quote versions, PDF download, public buyer review, buyer PO, sales order, mock payments, delivery handoff, renewal/expansion tasks.
- `M5`: Problem 6 — pipeline columns/table, owner history, next action enforcement, rule-based stalled flags, weighted forecast ("rule-based estimate"), unified dashboard.
- `M6`: Demo pass — seed data, end-to-end story, demo guide, list of mocked parts.
