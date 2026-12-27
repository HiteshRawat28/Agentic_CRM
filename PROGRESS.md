# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **M0: Inspect complete**; waiting for `"continue"` and DB migration decision before M1
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
  - Auth/users/sessions/audit (`0000`), campaigns + `discovery_jobs` (`FOR UPDATE SKIP LOCKED`) + mock Apollo + dedup (`0001`), facilities/evidence/rule_sets `v0`/leads/assessments + mock Exa & LLM (`0002`, 90/90 ground truth), contacts + mock Hunter email verification (`0003`), review queue with required reasons & overrides (`0005`/M5), RFC-4180 CSV import (`0004`, 19/19 rows), dashboard + safety checks (M7).
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`):
  - Browser Gemini Live (`gemini-3.8-live`, `v1beta`) with locked ephemeral tokens, shared editable `"Asha"` prompt (`/calls/settings`), Postgres persistence (`0005_sloppy_joseph.sql`), opt-out blocking before minting tokens, phone transcript gating (`"Phone call transcripts will be available with an upgraded Twilio account."`), and allowlisted Twilio trial outbound webhook probe (`bcc7c4d`, not yet pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (branch `problems-3-6`, commit below):
  - Created branch `problems-3-6` from `bcc7c4d` so `main` stays stable.
  - Committed `docs/PHASES_PROBLEMS_3_6.md` and recorded `docs/decisions/0005-problems-3-6-mock-providers.md`.
  - Updated `AGENTS.md` to approve Problems 3–6 with mock providers only.
  - Completed codebase gap audit for M1–M6 (zero DB migrations run in M0).

## In progress
- Waiting for user confirmation (`"continue"`) and decision on whether to apply M1–M5 migrations to the shared Neon `DATABASE_URL` or provide a separate Neon branch URL for `problems-3-6`.

## Next step
- **M1 (Shared core):** `activities`, `tasks` (`FOR UPDATE SKIP LOCKED`), `opportunities`, `pipeline_stages`, `opportunity_stage_history`, shared `policy` service (mode/opt-out/business hours/approval), and account timeline page including existing `voice_calls`.

## Known problems
- Branch `problems-3-6` and `main` currently share one Neon `DATABASE_URL` in `.env` — **must confirm with user before applying M1 migration**.
- `bcc7c4d` (Twilio webhook probe) is local on `main` and `problems-3-6` (not yet pushed to GitHub; user pushes manually).
- `GEMINI_API_KEY`, `TWILIO_*`, and `DEMO_CALL_ALLOWLIST` are configured in Vercel per user, not in local `.env`.
- Note: `tests/safety.test.ts` blocks `send|whatsapp|sms|outreach` filenames in `src/app/api`; future mock endpoints in M2 must stay visibly mock-only and keep real outbound sending impossible.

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
