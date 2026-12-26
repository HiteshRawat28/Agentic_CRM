# Progress

**Current milestone:** 5 (complete & verified against Neon; ready to push for Vercel deploy)
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Milestone 1** (`9a14c13`, `8637a89`, `09e427e`, `a49ef53`):
  - Docs, fixtures, decision log, Next.js 16 + Drizzle + Zod 4 + Tailwind 4 + Vitest 5, `users`/`sessions`/`audit_events`, constant-time env-var demo login, CSRF, `/health`, `/ready`, empty portal shell, verified live on Vercel + Neon.
- **Milestone 2** (`5107cf8`):
  - `pg_trgm` + campaigns, jobs (`FOR UPDATE SKIP LOCKED`), Mock Apollo adapter, normalization & dedup, `/campaigns` + `/campaigns/[id]`, verified live on Vercel + Neon (`0 new · 30 linked` on repeat run).
- **Milestone 3** (`bd88798`, `15d2144`):
  - `facilities`, `evidence`, `facility_assets`, `rule_sets` (`v0`), `leads`, `lead_assessments`; Mock Exa + LLM with excerpt check; qualification & suitability engine; **90/90 `ground_truth.json` match**; `/plants`, `/leads`, `/leads/[id]`, **Run Research & Qualify**; `files.zip` in `.gitignore`.
- **Milestone 4** (`55ed209`):
  - `contacts`, `account_contacts`, `contact_verifications`; Mock Apollo contacts (ignoring Apollo `email_status`) + Mock Hunter verifier (`_at_` keys); fit-status gating (`not_fit`/`incomplete` skipped); honest email status badges + **Re-verify** button on `/leads/[id]` + **Find Contacts** on `/campaigns/[id]`.
- **Milestone 5** (local commit below; no DB migration needed):
  - Added Zod schemas (`src/lib/schemas/review.ts`) enforcing a required trimmed reason (≥ 3 chars) on every review decision.
  - Added pure `src/server/modules/review/service.ts` (no Next.js imports) + `src/lib/review-api.ts`:
    - Lists conflicting `evidence`, `needs_review` `leads`, and open `possible_duplicates`.
    - `PATCH /api/v1/evidence/:id` (accept/reject with required reason → audit + automatic lead reassessment).
    - `POST /api/v1/duplicates/:id/reject` (keep separate with required reason → audit; merge/unmerge intentionally skipped per `BUILD_NOW.md`).
    - `PUT, DELETE /api/v1/leads/:id/override` (set/remove qualification override with required reason → audit; override persists across reassessment).
    - `GET /api/v1/review-items`.
  - Built `/review` UI (`src/components/review-client.tsx`) with 3 sections (Conflicting Evidence, Qualification Reviews & Overrides, Possible Duplicates), required reason inputs, live refresh, and links to `/leads/[id]`. No unfinished Merge/Unmerge buttons shown.
  - Verified:
    - `pnpm typecheck`, `pnpm lint`, `pnpm test` (8 files, 31/31 including 90/90 `ground_truth.json`), `pnpm build` — all green.
    - Neon integration check: `conflictingEvidenceCount: 2`, `leadsNeedsReviewCount: 1`, `openDuplicatesCount: 2`, short reason rejected, override persisted across `reassessLead()`, override cleared cleanly, and `audit_events` recorded all 3 actions.

## In progress
- Push Milestone 3 + 4 + 5 commits to `origin/main` so Vercel auto-deploys (git push requires user credentials in this environment).

## Next step
- Milestone 6: CSV import (`imports` table, `POST /api/v1/campaigns/:id/imports`, `POST /api/v1/imports/:id/confirm`, duplicate handling matching `DATA_CONTRACT.md` rows 1–19, formula escaping on export).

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
