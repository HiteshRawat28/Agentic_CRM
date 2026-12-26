# Progress

**Current milestone:** 6 (complete & verified against Neon; ready to push for Vercel deploy)
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Milestone 1** (`9a14c13`, `8637a89`, `09e427e`, `a49ef53`):
  - Docs, fixtures, decision log, Next.js 16 + Drizzle + Zod 4 + Tailwind 4 + Vitest 5, `users`/`sessions`/`audit_events`, constant-time env-var demo login, CSRF, `/health`, `/ready`, empty portal shell, verified live on Vercel + Neon.
- **Milestone 2** (`5107cf8`):
  - `pg_trgm` + campaigns, jobs (`FOR UPDATE SKIP LOCKED`), Mock Apollo adapter, normalization & dedup, `/campaigns` + `/campaigns/[id]`, verified live on Vercel + Neon (`0 new · 30 linked` on repeat run).
- **Milestone 3** (`bd88798`, `15d2144`):
  - `facilities`, `evidence`, `facility_assets`, `rule_sets` (`v0`), `leads`, `lead_assessments`; Mock Exa + LLM with excerpt check; qualification & suitability engine; **90/90 `ground_truth.json` match**; `/plants`, `/leads`, `/leads/[id]`, **Run Research & Qualify**; `files.zip` in `.gitignore`.
- **Milestone 4** (`55ed209`):
  - `contacts`, `account_contacts`, `contact_verifications`; Mock Apollo contacts (ignoring Apollo `email_status`) + Mock Hunter verifier (`_at_` keys); fit-status gating (`not_fit`/`incomplete` skipped); honest email status badges + **Re-verify** on `/leads/[id]` + **Find Contacts** on `/campaigns/[id]`.
- **Milestone 5** (`3f1cbad`):
  - Review queue (`/review`) with required reason on every decision (`PATCH /evidence/:id` → reassess, `POST /duplicates/:id/reject`, `PUT/DELETE /leads/:id/override` persisting across reassessment, all audited).
- **Milestone 6** (local commit below):
  - Added Drizzle migration `src/db/migrations/0004_moaning_senator_kelly.sql` (`imports` table with `raw_csv` for stateless serverless preview→confirm, dropped after processing). Applied to Neon.
  - Added pure CSV modules (no Next.js imports):
    - `src/server/modules/imports/csv.ts`: RFC-4180 parser, formula prefix escaping (`= + - @ \t \r`), 5 MB / 5,000 row limits, column mapper, row validator.
    - `src/server/modules/imports/service.ts`: preview, idempotent confirm using `FLOWS.md` §4 dedup + sorted advisory locks + normalized-row-hash `source_records`, formula-escaped CSV report export.
  - Added API routes (session-protected; state changes require `X-CSRF-Token`):
    - `POST /api/v1/campaigns/:id/imports` (multipart or JSON upload → preview)
    - `POST /api/v1/imports/:id/confirm` (requires `Idempotency-Key`)
    - `GET /api/v1/imports/:id` (JSON report or `?download=errors` formula-escaped CSV)
  - Built `/imports` UI (`src/components/imports-client.tsx`) with file upload, preview with rejected rows, confirm, row-by-row outcome table, downloadable report CSV, and import history.
  - Verified:
    - `pnpm typecheck`, `pnpm lint`, `pnpm test` (9 files, 33/33 including 90/90 `ground_truth.json`), `pnpm build` — all green.
    - **Neon integration test on `fixtures/csv/leads_import.csv` (19/19 rows match `DATA_CONTRACT.md`):**
      - Rows 1–12: `linked`
      - Row 13: `linked` (`exact_repeat_csv_row`)
      - Row 14: `linked` (same domain, legal-suffix & case variant)
      - Row 15: `possible_duplicate` (`similar_name_missing_domain`)
      - Row 16: `possible_duplicate` (`same_domain_different_name`)
      - Row 17: `rejected` (`company name missing`)
      - Row 18: `rejected` (`invalid email`)
      - Row 19: `linked` (`formulaEscaped: true`)
      - Re-upload: **`0` new accounts, `0` new possible duplicates**. Cleaned up synthetic test rows (`90` accounts remain intact).

## In progress
- Push Milestones 3–6 commits to `origin/main` so Vercel auto-deploys (git push requires user credentials in this environment).

## Next step
- Milestone 7: Dashboard counts (`/api/v1/dashboard/lead-intelligence` + `/dashboard`) and clear empty/error states across all views.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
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
