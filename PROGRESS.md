# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **M1: Shared core complete** (migrated on isolated Neon branch `problems-3-6`); waiting for `"continue"` before M2
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`): complete (`bcc7c4d` Twilio probe local, not pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (`29a60bc`): branch `problems-3-6`, `docs/PHASES_PROBLEMS_3_6.md`, `docs/decisions/0005-problems-3-6-mock-providers.md`, updated `AGENTS.md`.
- **Problems 3–6 M1 — Shared core** (branch `problems-3-6`, commit below):
  - Isolated Neon DB branch configured in local `.env` (`ep-falling-glitter-brtcr566-pooler.c-6.ap-southeast-1.aws.neon.tech`); `main` DB untouched.
  - Migration `0006_early_kree.sql` applied & seeded: `policy_settings`, `pipeline_stages` (7 sample stages, inline UNIQUE `key`), `opportunities` (`amount_paise` bigint), `opportunity_stage_history`, `activities`, `tasks` (partial unique `idempotency_key` + `FOR UPDATE SKIP LOCKED` claim).
  - Pure server modules: `src/server/modules/policy/service.ts` (Autonomous/Copilot mode, `voice_opt_outs` check, `Asia/Kolkata` business hours, approval gate, INR paise formatter) and `src/server/modules/core/service.ts` (atomic single-tx deal create/stage move, illegal transition rejection, unified timeline merging `activities` + existing `voice_calls`, idempotent tasks + `claimDueTasks`).
  - APIs: `GET/PUT /api/v1/policy`, `GET /api/v1/pipeline-stages`, `GET/POST /api/v1/opportunities`, `GET /api/v1/opportunities/[id]`, `POST /api/v1/opportunities/[id]/stage`, `GET /api/v1/accounts/[id]/timeline`, `POST /api/v1/accounts/[id]/activities`, `GET/POST /api/v1/tasks`, `POST /api/v1/tasks/[id]/status`.
  - UI pages: `/opportunities`, `/opportunities/[id]`, `/accounts/[id]` (unified timeline incl. voice calls), `/tasks`, `/settings` (Policy), sidebar links, and timeline/deal links on `/leads/[id]`.
  - Docs extended: `docs/SCHEMA_DESIGN.md`, `docs/API_SPEC.md`, `docs/FLOWS.md`.
  - Tests & checks: `tests/core-policy.test.ts` (unit tests for stage rules, policy, IST hours, paise formatting), live Neon branch smoke test (`M1_NEON_SMOKE_OK`, synthetic rows deleted by ID), `typecheck`, `lint`, `test` (13 files, 47/47), `build`.

## In progress
- Waiting for user confirmation (`"continue"`) before starting **M2 (Problem 3: conversations)**.

## Next step
- **M2 (Problem 3 — conversations):** `conversations`, `messages`, internal notes, inbox filters, mock email & WhatsApp (enforcing 24h free-form WhatsApp rule), public token-gated web chat page with rate/input limits, AI summary/objections/reply draft (explicit Gemini vs mock setting), escalation, opt-out detection, search.

## Known problems
- Local `.env` points to the isolated Neon branch `problems-3-6` (Vercel Preview does not have this branch URL yet — add when ready to deploy a preview).
- `bcc7c4d` (Twilio webhook probe) is local on `main` and `problems-3-6` (not yet pushed to GitHub).
- Note: `tests/safety.test.ts` blocks `send|whatsapp|sms|outreach` filenames in `src/app/api`; keep M2 mock routes cleanly named so real outbound sending stays blocked.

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
