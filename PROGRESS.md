# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **M3: Problem 4 (Follow-ups & Demos) complete** (migrated on isolated Neon branch); waiting for `"continue"` before M4
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`): complete (`bcc7c4d` Twilio probe local, not pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (`29a60bc`): branch `problems-3-6`, `docs/PHASES_PROBLEMS_3_6.md`, `docs/decisions/0005-problems-3-6-mock-providers.md`, updated `AGENTS.md`.
- **Problems 3–6 M1 — Shared core** (`13d5696`): migration `0006_early_kree.sql`, `policy`, `core`, `/opportunities`, `/accounts/[id]`, `/tasks`, `/settings`.
- **Problems 3–6 M2 — Problem 3: Conversations & Inbox** (`5dec71a`): migration `0007_whole_smiling_tiger.sql`, `/inbox`, `/inbox/[id]`, `/chat/[token]`.
- **Problems 3–6 M3 — Problem 4: Follow-ups & Demos** (branch `problems-3-6`, commit below):
  - Migration `0008_living_strong_guy.sql` applied on isolated Neon branch: `demo_bookings` (partial unique index `(host_key, slot_start_utc) WHERE status = 'booked'` prevents double-booking atomically), `task_deliveries` (unique `idempotency_key` guarantees at-most-once send).
  - Pure server modules: `src/server/modules/demos/calendar.ts` (sample Mon–Sat IST hosts/slots, book, atomic reschedule tx, cancel, missed → auto follow-up task), `src/server/modules/tasks/processor.ts` (`cancelPendingTasksForOptOut` wired into voice & inbox opt-out too, idempotent `processDueTasksBatch`).
  - APIs & cron: `GET/POST /api/v1/tasks/process` (`CRON_SECRET` Bearer + session/CSRF), `GET/POST /api/v1/demos`, `POST /api/v1/demos/[id]/action`, `vercel.json` single daily Hobby cron (`0 4 * * *` = 09:30 IST).
  - UI: updated `/tasks` (**Process due tasks** button, 15 s auto-poll toggle, summary banner), new `/demos` (simple List & Week views, visibly labelled Mock Calendar, book/reschedule/cancel/complete/missed), sidebar link.
  - Docs extended: `docs/SCHEMA_DESIGN.md`, `docs/API_SPEC.md`, `docs/FLOWS.md`.
  - Tests & checks: `tests/demos.test.ts`, live Neon branch smoke test (`M3_NEON_SMOKE_OK` incl. concurrent race double-booking test), `typecheck`, `lint`, `test` (15 files, 54/54), `build`.

## In progress
- Waiting for user confirmation (`"continue"`) before starting **M4 (Problem 5: quotes to renewal)**.

## Next step
- **M4 (Problem 5 — quotes to renewal):** sample catalogue, deterministic price/discount/tax rules (labelled `"sample, not approved by OSWAR Teck"`), immutable quote versions, on-request PDF generation, public expiring buyer review page (accept/reject/request changes), separate `buyer_pos` and `sales_orders`, mock payments (incl. partial payment), delivery handoff, renewal/expansion tasks.

## Known problems
- Local `.env` points to isolated Neon branch `problems-3-6` (Vercel Preview does not have this branch URL yet).
- `bcc7c4d` (Twilio webhook probe) is local on `main` and `problems-3-6` (not yet pushed to GitHub).
- Set `CRON_SECRET` in Vercel when deploying the daily cron (`0 4 * * *`).

## How to run and test
```bash
cp .env.example .env          # fill DATABASE_URL, SESSION_SECRET (32+ chars), DEMO_LOGIN_EMAIL, DEMO_LOGIN_PASSWORD, GEMINI_API_KEY
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```
Checks:
```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
