# Progress

**Current milestone:** 7 of 7 (Fast Build complete & verified against Neon; ready to push Milestones 3–7 to `origin/main` for Vercel auto-deploy)
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Milestone 1** (`9a14c13`, `8637a89`, `09e427e`, `a49ef53`): App, Neon PostgreSQL, Drizzle migrations, seed, constant-time env-var demo login, CSRF, `/health`, `/ready`, portal shell with fictional-data banner, verified live on Vercel.
- **Milestone 2** (`5107cf8`): `pg_trgm`, campaigns, `FOR UPDATE SKIP LOCKED` batch processing, Mock Apollo adapter, normalization & dedup, `/campaigns` + `/campaigns/[id]`, verified live (`0 new · 30 linked` on repeat run).
- **Milestone 3** (`bd88798`, `15d2144`): `facilities`, `evidence`, `facility_assets`, `rule_sets` (`v0`), `leads`, `lead_assessments`; Mock Exa + LLM with verbatim excerpt check; qualification & per-plant suitability scoring; **90/90 `ground_truth.json` match**; `/plants`, `/leads`, `/leads/[id]`, **Run Research & Qualify**; `files.zip` in `.gitignore`.
- **Milestone 4** (`55ed209`): `contacts`, `account_contacts`, `contact_verifications`; Mock Apollo contacts (ignores Apollo `email_status`) + Mock Hunter verifier (`_at_` keys); `not_fit`/`incomplete` gating; honest email status badges + **Re-verify** + **Find Contacts**.
- **Milestone 5** (`3f1cbad`): Review queue (`/review`) with required reason on every decision (`PATCH /evidence/:id` → reassess, `POST /duplicates/:id/reject`, `PUT/DELETE /leads/:id/override` persisting across reassessment, all audited).
- **Milestone 6** (`ef1e279`): `imports` table, RFC-4180 CSV parser, formula escaping (`= + - @ \t \r`), 5 MB / 5,000 row limits, `/imports` UI, **19/19 `leads_import.csv` rows match `DATA_CONTRACT.md`**, `0` new rows on re-upload.
- **Milestone 7** (local commit below; no DB migration needed):
  - Added pure `src/server/modules/dashboard/service.ts` + `GET /api/v1/dashboard/lead-intelligence`.
  - Updated `/dashboard` (`src/app/(portal)/dashboard/page.tsx`) with live counts (Companies, Qualified, High-Suitability Plants, Decision-Makers, Open Review Items, Campaigns & Imports), breakdowns (Fit Status, Suitability Bands, Email Verification keeping `accept_all`/`unknown` separate from `valid`, Industries, Review Queue, Job Health), empty state, and DB error state.
  - Added portal `error.tsx`, `loading.tsx`, and `not-found.tsx` fallbacks.
  - Added `tests/safety.test.ts` verifying zero `ground_truth` references in `src/` and zero outreach endpoints in `src/app/api`.
  - Verified:
    - `pnpm typecheck`, `pnpm lint`, `pnpm test` (**10 files, 35/35** including **90/90 `ground_truth.json`**), `pnpm build` — all green.
    - Neon live counts check: `6` campaigns, `90` accounts (`30`/`30`/`30`), `2` facilities, `3` leads, `6` contacts (`5` valid, `1` accept_all), `5` open review items, `186/186` jobs succeeded, `0` failed.
    - Secrets grep across tracked non-doc files: none found.

## In progress
- Push Milestones 3–7 commits (`bd88798`..HEAD) to `origin/main` so Vercel auto-deploys (git push requires user credentials in this environment).

## Next step
- Run `git push` from terminal, verify live `/dashboard`, `/campaigns`, `/plants`, `/leads`, `/review`, `/imports` in a private browser window.
- Optional follow-up: set Vercel region `sin1` in `vercel.json` and batch SQL queries in `campaigns/service.ts` to eliminate `iad1` ↔ `ap-southeast-1` lag.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- Vercel (`iad1`) ↔ Neon (`ap-southeast-1`) cross-region latency makes unbatched campaign processing slow (step-by-step fix guide provided earlier).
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
