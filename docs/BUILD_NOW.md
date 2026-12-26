# Fast Build: hosted Problem 1 demo

Use this for the first deadline. It overrides the stack and phase order in the other documents. The data rules in FLOWS, SCHEMA_DESIGN and DATA_CONTRACT still apply.

## Deviation from the baseline (record in `docs/decisions/`)
| Baseline | Fast build | Why |
|---|---|---|
| Next.js + NestJS + worker | One Next.js app | One deployment |
| Redis + BullMQ | `discovery_jobs` table, processed in small batches | No extra service |
| Docker PostgreSQL | Hosted PostgreSQL (for example Neon) | Online link |
| Users and roles | One demo login from environment variables | Less to build |

Hosting suggestion: Vercel with Neon. Check the current free-tier terms.

Keep business logic in `src/server/modules/<name>` with no Next.js imports, so it can move to NestJS later.

**Batch processing:** `POST /api/v1/campaigns/:id/process` handles a few pending jobs and returns progress. The progress page calls it until none remain. Claim jobs with `FOR UPDATE SKIP LOCKED` so double calls are safe.

**Fixtures:** make sure the `fixtures/` folder is included in the server bundle of the deployment.

## Milestones (deploy after each; stop anywhere and still have a demo)
1. App, database, migrations, demo login, deployed empty shell.
2. Campaign: run mock discovery for an industry; companies saved without duplicates.
3. Evidence, qualification and suitability; ranked plant list and detail with evidence.
4. Decision-makers and email status.
5. Review queue with required reason.
6. CSV import with duplicate handling.
7. Dashboard counts and empty and error states.

If time runs short, cut from the bottom. Skip merge/unmerge, user management, suppressions and provider usage screens in this build; show nothing unfinished.

## Check before showing
- All 90 companies match `ground_truth.json` for fit and suitability (write a script or test).
- CSV results match DATA_CONTRACT.
- Running a campaign twice adds nothing.
- The link works in a private window.
- No secrets in the repository.
- The screen says the data is fictional.

## First message to the coding agent
> Read `docs/BUILD_NOW.md`, then `docs/README.md`, `docs/DATA_CONTRACT.md`, `docs/FLOWS.md` and `docs/SCHEMA_DESIGN.md`. Build milestone 1 only, deploy it, and report what works, what is mocked and what you need from me. Continue one milestone at a time. Do not start features from `ROADMAP.md`.
