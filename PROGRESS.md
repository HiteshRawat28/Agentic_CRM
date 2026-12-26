# Progress

**Current milestone:** 2 (complete & verified against Neon; ready to push for Vercel deploy)
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Milestone 1** (`9a14c13`, `8637a89`, `09e427e`, `a49ef53`):
  - Docs, mock fixtures, decision log (`docs/decisions/0001-fast-build-baseline.md`), Next.js 16 + Drizzle + Zod 4 + Tailwind 4 + Vitest 5 scaffold, `users`/`sessions`/`audit_events` migration & seed, constant-time env-var login, CSRF protection, `/health`, `/ready`, empty portal shell with fictional-data banner, deployed and verified live on Vercel + Neon.
- **Milestone 2** (local commit below):
  - Added Drizzle migration `src/db/migrations/0001_slow_blink.sql` with `CREATE EXTENSION IF NOT EXISTS pg_trgm;` and tables: `accounts`, `discovery_campaigns`, `campaign_accounts`, `discovery_jobs`, `source_records`, `provider_usage`, `possible_duplicates`. Applied to Neon.
  - Added pure business modules (no Next.js imports):
    - `src/server/modules/dedup/normalize.ts`: name/domain/CIN/place/industry normalization, sorted advisory lock keys, trigram similarity, and `FLOWS.md` §4 matching rules.
    - `src/server/modules/providers/types.ts` and `src/server/modules/providers/mock-apollo.ts`: Zod-validated mock Apollo adapter reading `fixtures/apollo/organization_search` and `organization_enrich` (missing files return empty; no-domain orgs skipped safely; path-traversal guarded).
    - `src/server/modules/campaigns/service.ts`: campaign create/start/cancel/list, `FOR UPDATE SKIP LOCKED` batch processing with stale-lock recovery, atomic provider call budget reservation, sorted `pg_advisory_xact_lock`, exact `source_records` lookup so re-running the same campaign links all orgs (including no-domain orgs) with 0 duplicates, and exponential retry backoff for transient errors.
  - Added Zod schemas (`src/lib/schemas/campaigns.ts`) and authenticated, CSRF-protected routes:
    - `GET, POST /api/v1/campaigns`
    - `GET /api/v1/campaigns/:id`
    - `POST /api/v1/campaigns/:id/start` (`202`, requires `Idempotency-Key`)
    - `POST /api/v1/campaigns/:id/process` (batch processing)
    - `POST /api/v1/campaigns/:id/cancel`
    - `GET /api/v1/campaigns/:id/jobs`, `GET /api/v1/campaigns/:id/accounts`
  - Built `/campaigns` (create & run form + campaign history) and `/campaigns/[id]` (auto-polling progress loop, Start/Resume/Cancel controls, job & result counts, discovered companies table showing match state and HQ location labelled separately from plant location).
  - Local checks green: `pnpm typecheck`, `pnpm lint`, `pnpm test` (5 files, 23/23), `pnpm build`.
  - Live Neon integration check passed (cleaned up after running):
    - Campaign 1 (`steel`, concurrent double `processCampaignBatch` calls): `completed`, 30 discovered, 30 new, 29 enriched (1 no-domain skipped), 0 possible duplicates, 31/31 jobs succeeded, 31 calls.
    - Campaign 2 (`steel` re-run): `completed`, 30 discovered, 0 new, 30 linked, 0 possible duplicates, `addedBySecondRun: 0`.

## In progress
- Push Milestone 2 commit to `origin/main` so Vercel auto-deploys (git push requires user credentials in this environment).

## Next step
- Milestone 3: `facilities`, `facility_assets`, `evidence`, `rule_sets`, `leads`, `lead_assessments`; mock Exa search & LLM extraction adapters with excerpt check; qualification rules and per-plant `pdm_suitability` scoring; ranked plant list & lead detail UI.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- Login rate limiter is in-memory per serverless instance.
- `pg` emits a minor SSL mode deprecation warning (`sslmode=verify-full` recommended in Neon URL).
- `vitest.config.ts` emits a benign Vite ESM config warning (rename to `.mts` later if desired).
- Campaign processing from India to Neon over the public internet took ~50s per 30-company campaign; Vercel (`iad1`) co-located with Neon will be significantly faster per batch.

## How to run and test
```bash
cp .env.example .env          # fill DATABASE_URL, SESSION_SECRET (32+ chars), DEMO_LOGIN_EMAIL, DEMO_LOGIN_PASSWORD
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
