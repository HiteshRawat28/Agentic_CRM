# Progress

**Current milestone:** 3 (complete & verified against Neon + 90/90 `ground_truth.json`; ready to push for Vercel deploy)
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Milestone 1** (`9a14c13`, `8637a89`, `09e427e`, `a49ef53`):
  - Docs, mock fixtures, decision log, Next.js 16 + Drizzle + Zod 4 + Tailwind 4 + Vitest 5 scaffold, `users`/`sessions`/`audit_events`, env-var demo login, CSRF, `/health`, `/ready`, empty shell, verified live on Vercel + Neon.
- **Milestone 2** (`5107cf8`):
  - `pg_trgm` + `accounts`, `discovery_campaigns`, `campaign_accounts`, `discovery_jobs`, `source_records`, `provider_usage`, `possible_duplicates`, Mock Apollo adapter, `FOR UPDATE SKIP LOCKED` batch processing, normalization & dedup, `/campaigns` + `/campaigns/[id]`, verified live on Vercel + Neon (`0 new · 30 linked` on repeat run).
- **Milestone 3** (local commit below):
  - Added Drizzle migration `src/db/migrations/0002_mute_black_queen.sql` (`facilities`, `evidence`, `facility_assets`, `rule_sets`, `leads`, `lead_assessments`). Applied to Neon and seeded active `rule_sets` `v0` (verified idempotent on double seed).
  - Implemented pure business modules (no Next.js imports):
    - `src/server/modules/providers/mock-exa.ts` & `mock-llm.ts`: Zod-validated mock Exa + LLM extraction with verbatim excerpt verification (`validateClaimExcerpt`) and domain-based `sourceType` derivation.
    - `src/server/modules/qualification/rules.ts`: `FLOWS.md` §5 qualification rules (categorical fit status, intent, confidence, priority A–D) and §6 per-plant `pdm_suitability` scoring (`score`, `rangeMax`, `coverage`, `band`; excludes `not_fit`, `incomplete`, and conflicting items). No `product_compatibility`.
    - `src/server/modules/research/service.ts`: persists Exa `source_records`, deduped `evidence` (with conflict detection), `facilities`, `facility_assets`, `leads` (preserving human overrides), and append-only `lead_assessments`. Fixed Drizzle UUID array serialization (`or`/`inArray` and `sql.join`).
  - Integrated `research_company` jobs into `src/server/modules/campaigns/service.ts` (bulk-insert queued jobs per search page + `queueResearchForCampaign` backfill for existing campaigns).
  - Added API routes:
    - `POST /api/v1/campaigns/:id/research`
    - `GET /api/v1/plants`
    - `GET /api/v1/facilities/:id/assessment`
    - `GET /api/v1/leads`, `GET /api/v1/leads/:id`, `POST /api/v1/leads/:id/reassess`
  - Built UI: `/plants` (ranked table with score/range/coverage/band, filters, site-survey disclaimer), `/leads` (status/priority/intent/confidence/plant-vs-HQ table with filters), `/leads/[id]` (dimension cards, factor breakdown, verbatim evidence table, Reassess button), and **Run Research & Qualify** button on `/campaigns/[id]`.
  - Verified:
    - `tests/ground-truth.test.ts`: **90/90** mock companies match `fixtures/ground_truth.json` for fit status and suitability score/coverage/band; every excerpt validated verbatim; fabricated excerpt rejected.
    - `pnpm typecheck`, `pnpm lint`, `pnpm test` (6 files, 25/25), `pnpm build` — all green.
    - Live Neon integration check on 3 steel examples (`Aravali Ispat`, `Vindhya Ispat`, `Deccan Steel Traders`): persisted cleanly, re-run added 0 duplicates (`facilities: 2, evidence: 22, assets: 8, leads: 3`), ranked plants excluded `not_fit` & conflicting records.

## In progress
- Push Milestone 3 commit to `origin/main` so Vercel auto-deploys (git push requires user credentials in this environment).

## Next step
- Optional performance pass before/during Milestone 4: set Vercel region `sin1` in `vercel.json` + batch remaining SQL queries in `campaigns/service.ts`.
- Milestone 4: decision-makers (`contacts`, `account_contacts`, `contact_verifications`) and email verification status.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- Untracked `files.zip` in repo root (left untouched).
- Vercel (`iad1`) ↔ Neon (`ap-southeast-1`) cross-region latency makes unbatched campaign processing slow (optimization plan documented in chat).
- `pg` emits a minor SSL mode deprecation warning (`sslmode=verify-full` recommended in Neon URL).
- `vitest.config.ts` emits a benign Vite ESM config warning.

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
