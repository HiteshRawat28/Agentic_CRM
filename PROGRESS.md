# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **M5: Problem 6 (Pipeline & Forecast) complete** (migrated on isolated Neon branch); waiting for `"continue"` before M6 (final Demo Pass)
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`): complete (`bcc7c4d` Twilio probe local, not pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (`29a60bc`): branch `problems-3-6`, `docs/PHASES_PROBLEMS_3_6.md`, `docs/decisions/0005-problems-3-6-mock-providers.md`, updated `AGENTS.md`.
- **Problems 3–6 M1 — Shared core** (`13d5696`): migration `0006_early_kree.sql`, `policy`, `core`, `/opportunities`, `/accounts/[id]`, `/tasks`, `/settings`.
- **Problems 3–6 M2 — Problem 3: Conversations & Inbox** (`5dec71a`): migration `0007_whole_smiling_tiger.sql`, `/inbox`, `/inbox/[id]`, `/chat/[token]`.
- **Problems 3–6 M3 — Problem 4: Follow-ups & Demos** (`2f213af`): migration `0008_living_strong_guy.sql`, task processor, daily cron `vercel.json`, `/demos`.
- **Problems 3–6 M4 — Problem 5: Quotes to Renewal** (`0167f7f`): migration `0009_complex_fabian_cortez.sql`, `/quotes`, `/quotes/[id]`, `/orders`, `/q/[token]`.
- **Problems 3–6 M5 — Problem 6: Pipeline & Forecast** (branch `problems-3-6`, commit below):
  - Migration `0010_low_la_nuit.sql` applied on isolated Neon branch: `opportunity_owner_history`.
  - Pure server module `src/server/modules/pipeline/forecast.ts`: rule-based stalled flags (missing/overdue next action or `>7d` inactivity), hand-verified integer-paise weighted forecast (`"rule-based estimate"`) by stage/owner/region/month, `resolveRuleTargetStage` / `advanceOpportunityByRule`, `reassignOpportunityOwner`, `getUnifiedRevenueDashboard`.
  - APIs: `GET /api/v1/pipeline`, `POST /api/v1/opportunities/[id]/owner`, `GET /api/v1/dashboard/revenue`.
  - UI: `/pipeline` (Columns + Table views with allowed stage selector, zero drag library, stalled badges, Owner/Region/Month forecast tables labelled `"rule-based estimate"`), updated `/dashboard` (Full-Funnel Overview across Leads, Calls, Replies, Demos, Orders, Revenue, Forecast), sidebar link.
  - Docs extended: `docs/SCHEMA_DESIGN.md`, `docs/API_SPEC.md`, `docs/FLOWS.md`.
  - Tests & checks: `tests/pipeline-forecast.test.ts` (hand-worked totals), read-only Neon check (`M5_NEON_READ_OK`), `typecheck`, `lint`, `test` (17 files, 61/61), `build`.

## In progress
- Waiting for user confirmation (`"continue"`) before starting **M6 (Demo pass: end-to-end seed story, demo guide & list of mocked parts)**.

## Next step
- **M6 (Demo pass):** idempotent seed script for one complete end-to-end story (lead → call → message → demo → quote → order → partial payment → pipeline/forecast), `docs/DEMO_GUIDE_P3_6.md`, and complete list of mocked parts.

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
