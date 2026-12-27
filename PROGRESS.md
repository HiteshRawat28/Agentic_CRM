# Progress

**Current milestone:** Problems 3–6 on branch `problems-3-6` (Decision 0005) — **ALL milestones M0–M6 complete locally** (migrated & demo-seeded on isolated Neon branch `problems-3-6`)
**Live link (main branch, untouched):** https://agentic-crm-nu.vercel.app

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and deployed on `main`.
- **Problem 2 voice demo (Decisions 0003 & 0004)** (`18c6b95`..`bcc7c4d`): complete (`bcc7c4d` Twilio probe local, not pushed to `origin/main`).
- **Problems 3–6 M0 — Inspect & scope approval** (`29a60bc`): branch `problems-3-6`, `docs/PHASES_PROBLEMS_3_6.md`, `docs/decisions/0005-problems-3-6-mock-providers.md`, updated `AGENTS.md`.
- **Problems 3–6 M1 — Shared core** (`13d5696`): migration `0006_early_kree.sql`, `policy`, `core`, `/opportunities`, `/accounts/[id]`, `/tasks`, `/settings`.
- **Problems 3–6 M2 — Problem 3: Conversations & Inbox** (`5dec71a`): migration `0007_whole_smiling_tiger.sql`, `/inbox`, `/inbox/[id]`, `/chat/[token]`.
- **Problems 3–6 M3 — Problem 4: Follow-ups & Demos** (`2f213af`): migration `0008_living_strong_guy.sql`, task processor, daily cron `vercel.json`, `/demos`.
- **Problems 3–6 M4 — Problem 5: Quotes to Renewal** (`0167f7f`): migration `0009_complex_fabian_cortez.sql`, `/quotes`, `/quotes/[id]`, `/orders`, `/q/[token]`.
- **Problems 3–6 M5 — Problem 6: Pipeline & Forecast** (`f13510d`): migration `0010_low_la_nuit.sql`, `/pipeline`, full-funnel `/dashboard`.
- **Problems 3–6 M6 — Demo pass** (branch `problems-3-6`, commit below):
  - `src/db/seed-demo-story.ts` (`pnpm db:seed:demo`): idempotent end-to-end story (Aravali Ispat lead → Asha browser call → Mock WhatsApp thread → completed mock demo → accepted quote `QT-DEMO-2026-0001` ₹5,01,500 → separate Buyer PO `PO-ARA-2026-101` → Sales Order `SO-DEMO-2026-0001` → partial mock payment ₹2,00,000 → `Negotiation / PO`, plus a stalled Vindhya Ispat deal, due follow-up, expansion +90 d & renewal +330 d tasks). Verified idempotent on 2× run (`DEMO_SEED_IDEMPOTENT_OK`).
  - `docs/DEMO_GUIDE_P3_6.md`: complete walkthrough, mocked/sample parts table, Vercel Preview deployment steps, and open questions for OSWAR Teck.
  - Final verification: `pnpm typecheck`, `pnpm lint`, `pnpm test` (**17 files, 61/61**), `pnpm build`.

## In progress
- **Complete on branch `problems-3-6`** — ready for your local walkthrough, optional Vercel Preview deployment, and future merge to `main` (only after applying migrations `0006`–`0010` to production DB).

## Next step
- Follow `docs/DEMO_GUIDE_P3_6.md` to walk through the seeded end-to-end story locally or deploy a Vercel Preview for `problems-3-6`.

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
