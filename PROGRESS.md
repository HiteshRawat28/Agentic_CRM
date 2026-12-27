# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **M4: Problem 5 (Quotes to Renewal) complete** (migrated on isolated Neon branch); waiting for `"continue"` before M5
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`): complete (`bcc7c4d` Twilio probe local, not pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (`29a60bc`): branch `problems-3-6`, `docs/PHASES_PROBLEMS_3_6.md`, `docs/decisions/0005-problems-3-6-mock-providers.md`, updated `AGENTS.md`.
- **Problems 3–6 M1 — Shared core** (`13d5696`): migration `0006_early_kree.sql`, `policy`, `core`, `/opportunities`, `/accounts/[id]`, `/tasks`, `/settings`.
- **Problems 3–6 M2 — Problem 3: Conversations & Inbox** (`5dec71a`): migration `0007_whole_smiling_tiger.sql`, `/inbox`, `/inbox/[id]`, `/chat/[token]`.
- **Problems 3–6 M3 — Problem 4: Follow-ups & Demos** (`2f213af`): migration `0008_living_strong_guy.sql`, task processor, daily cron `vercel.json`, `/demos`.
- **Problems 3–6 M4 — Problem 5: Quotes to Renewal** (branch `problems-3-6`, commit below):
  - Migration `0009_complex_fabian_cortez.sql` applied & seeded: `catalogue_products` (3 sample products), `quotes`, `quote_versions` (immutable snapshots + SHA-256 hashed buyer tokens), separate `buyer_pos` & `sales_orders`, `payments` (unique `idempotency_key`).
  - Pure server modules (`src/server/modules/quotes/`): `pricing.ts` (server-only integer-paise calculation, discount approval gate, payment status), `pdf.ts` (zero-dependency on-request PDF 1.4 generator), `service.ts` (create/revise/discount review/buyer link/public decision rejecting outdated & expired versions/PO/SO/idempotent mock & partial payments/handoff creating expansion + renewal tasks).
  - APIs: `/api/v1/catalogue`, `/api/v1/quotes` (+ `/[id]`, `/revise`, `/discount-review`, `/buyer-link`, `/pdf`), public `/api/v1/public/quotes/[token]`, `/api/v1/orders` (+ `/[id]/payments`, `/[id]/handoff`).
  - UI: `/quotes`, `/quotes/[id]`, `/orders` (separate Buyer POs & Sales Orders, partial payment status), standalone public `/q/[token]`, sidebar links.
  - Docs extended: `docs/SCHEMA_DESIGN.md`, `docs/API_SPEC.md`, `docs/FLOWS.md`.
  - Tests & checks: `tests/quotes.test.ts`, live Neon branch smoke test (`M4_NEON_SMOKE_OK`), `typecheck`, `lint`, `test` (16 files, 58/58), `build`.

## In progress
- Waiting for user confirmation (`"continue"`) before starting **M5 (Problem 6: pipeline & forecast)**.

## Next step
- **M5 (Problem 6 — pipeline & forecast):** pipeline columns + table with stage selector (no drag library), owner history, next action enforcement, rule-based stalled flags, weighted forecast by owner/region/month (`"rule-based estimate"`), expanded dashboard (leads, calls, replies, demos, orders, revenue).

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
