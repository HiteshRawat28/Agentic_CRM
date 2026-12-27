# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **M2: Problem 3 (Conversations) complete** (migrated on isolated Neon branch); waiting for `"continue"` before M3
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`): complete (`bcc7c4d` Twilio probe local, not pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (`29a60bc`): branch `problems-3-6`, `docs/PHASES_PROBLEMS_3_6.md`, `docs/decisions/0005-problems-3-6-mock-providers.md`, updated `AGENTS.md`.
- **Problems 3–6 M1 — Shared core** (`13d5696`): migration `0006_early_kree.sql`, `policy`, `core`, `/opportunities`, `/accounts/[id]`, `/tasks`, `/settings`.
- **Problems 3–6 M2 — Problem 3: Conversations & Inbox** (branch `problems-3-6`, commit below):
  - Migration `0007_whole_smiling_tiger.sql` applied on isolated Neon branch: `conversations`, `messages` (partial unique `idempotency_key`, hashed expiring `public_token_hash`).
  - Pure server modules (`src/server/modules/conversations/`): `guards.ts` (24h WhatsApp free-form rule, EN/Hinglish opt-out detection, unsupported product escalation, SHA-256 chat token hashing, sliding-window rate limiter), `adapters.ts` (visibly labelled mock email & WhatsApp), `ai.ts` (explicit `CONVERSATION_LLM_MODE=mock|gemini` with no silent fallback), `service.ts` (idempotent inbound ingestion, Copilot draft approval gate, policy re-check before send & approval, public chat isolation).
  - APIs (all compliant with `tests/safety.test.ts`): `GET/POST /api/v1/conversations`, `GET /api/v1/conversations/[id]`, `POST /inbound`, `POST /reply`, `POST /draft`, `POST /messages/[msgId]/review`, `POST /chat-link`, public rate-limited `GET/POST /api/v1/public/chat/[token]`.
  - UI: `/inbox` (search & filters), `/inbox/[id]` (mock badges, 24h window indicator, AI summary/objections/draft, Copilot approve/reject, simulate inbound with idempotency key, public chat link), standalone `/chat/[token]` (no CRM data exposed), sidebar link.
  - Docs extended: `docs/SCHEMA_DESIGN.md`, `docs/API_SPEC.md`, `docs/FLOWS.md`, `.env.example`.
  - Tests & checks: `tests/conversations.test.ts`, live Neon branch smoke test (`M2_NEON_SMOKE_OK`, synthetic rows cleaned up), `typecheck`, `lint`, `test` (14 files, 52/52), `build`.

## In progress
- Waiting for user confirmation (`"continue"`) before starting **M3 (Problem 4: follow-ups and demos)**.

## Next step
- **M3 (Problem 4 — follow-ups & demos):** callback and reminder task processor ("Process due tasks" + polling + daily Vercel Hobby cron), stop conditions (opt-out cancels pending tasks), mock calendar with atomic slot conflict prevention, book/reschedule/cancel/missed (missed creates follow-up).

## Known problems
- Local `.env` points to isolated Neon branch `problems-3-6` (Vercel Preview does not have this branch URL yet).
- `bcc7c4d` (Twilio webhook probe) is local on `main` and `problems-3-6` (not yet pushed to GitHub).
- Public chat rate limiter is in-memory per serverless instance (acceptable for free-tier demo; upgrade to DB/KV for multi-region production).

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
