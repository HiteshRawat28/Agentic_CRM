# Progress

**Current milestone:** 4 (complete & verified against Neon; ready to push for Vercel deploy)
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Milestone 1** (`9a14c13`, `8637a89`, `09e427e`, `a49ef53`):
  - Docs, mock fixtures, decision log, Next.js 16 + Drizzle + Zod 4 + Tailwind 4 + Vitest 5 scaffold, `users`/`sessions`/`audit_events`, env-var demo login, CSRF, `/health`, `/ready`, empty shell, verified live on Vercel + Neon.
- **Milestone 2** (`5107cf8`):
  - `pg_trgm` + campaigns, jobs (`FOR UPDATE SKIP LOCKED`), Mock Apollo adapter, normalization & dedup, `/campaigns` + `/campaigns/[id]`, verified live on Vercel + Neon (`0 new · 30 linked` on repeat run).
- **Milestone 3** (`bd88798`, `15d2144`):
  - `facilities`, `evidence`, `facility_assets`, `rule_sets` (`v0`), `leads`, `lead_assessments`; Mock Exa + LLM with verbatim excerpt check; qualification & per-plant suitability engine; **90/90 `ground_truth.json` match**; `/plants`, `/leads`, `/leads/[id]`, **Run Research & Qualify**; `.gitignore` includes `files.zip`.
- **Milestone 4** (local commit below):
  - Added Drizzle migration `src/db/migrations/0003_classy_random.sql` (`contacts`, `account_contacts` with `NULLS NOT DISTINCT` unique index, `contact_verifications`). Applied to Neon.
  - Added pure modules (no Next.js imports):
    - `src/server/modules/providers/mock-contacts.ts`: Zod-validated `people_search` / `people_match` adapter (deliberately ignores Apollo's `email_status`).
    - `src/server/modules/providers/mock-hunter.ts`: Zod-validated email verifier using `_at_` fixture keys.
    - `src/server/modules/contacts/relevance.ts`: `FLOWS.md` §5 contact relevance (`high | medium | contextual | unknown`), role-mailbox detection, and name compatibility.
    - `src/server/modules/contacts/service.ts`: gated on `qualified` / `needs_review` leads (skips `not_fit` / `incomplete`), persists contacts + plant links + append-only `contact_verifications` + `contact_relevance` assessments, never logs emails in plain text.
  - Wired `find_contacts` jobs into `src/server/modules/campaigns/service.ts` (auto-queued after `research_company` for eligible leads; `queueContactsForCampaign` backfill for existing campaigns).
  - Added API routes: `POST /api/v1/campaigns/:id/contacts`, `POST /api/v1/contacts/:id/verify`, and included `contacts` in `GET /api/v1/leads/:id`.
  - Updated `/leads/[id]` UI with **Decision-Makers & Email Status** table (honest badges: `accept_all` → *Accept-all (unconfirmed)*, `unknown` → *Unknown (unverified)*, never shown as verified; **Re-verify** button) and added **Find Contacts** button on `/campaigns/[id]`.
  - Verified:
    - `pnpm typecheck`, `pnpm lint`, `pnpm test` (7 files, 29/29 including 90/90 `ground_truth.json`), `pnpm build` — all green.
    - Neon integration check on `Aravali Ispat` (`qualified`), `Vindhya Ispat` (`needs_review`), and `Deccan Steel Traders` (`not_fit`):
      - `Aravali Ispat`: 2 contacts (`Maintenance Head` → `valid`, `Reliability Engineer Lead` → `accept_all`).
      - `Vindhya Ispat`: 4 contacts (`Maintenance Head`, `Managing Director`, `Operations Director`, `Procurement Manager`).
      - `Deccan Steel Traders`: skipped (`ineligible_fit_status`, `0` contacts).
      - Re-run added `0` duplicates (`contacts: 6`, `links: 6`, `verifications: 6`, `relevanceAssessments: 6`).

## In progress
- Push Milestone 3 + Milestone 4 commits to `origin/main` so Vercel auto-deploys (git push requires user credentials in this environment).

## Next step
- Milestone 5: Review queue UI (`possible_duplicates`, conflicting `evidence`, qualification overrides) with a required reason on every decision and full audit logging.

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
