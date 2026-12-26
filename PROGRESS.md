# Progress

**Current milestone:** 1 (code scaffolded and passing locally; waiting on Neon DB, GitHub remote, and Vercel deploy)
**Live link:** none yet

## Done
- Documents and mock data added (`9a14c13`).
- Recorded Fast Build decisions and aligned `API_SPEC.md`, `SCHEMA_DESIGN.md`, and `FLOWS.md` (`8637a89`).
- Scaffolded Next.js 16 + TypeScript (strict) + Tailwind 4 + Drizzle + Zod 4 + Vitest 5 with `pnpm@12.31.0` and lockfile.
- Configured `next.config.ts` to trace `fixtures/` into server routes while excluding `fixtures/ground_truth.json`.
- Created Milestone 1 Drizzle schema (`users`, `sessions`, `audit_events`), generated initial migration (`src/db/migrations/0000_luxuriant_shard.sql`), and added idempotent `src/db/seed.ts`.
- Implemented constant-time env-var demo login, hashed PostgreSQL sessions, HMAC-derived CSRF token checks, login rate limiting, and audit events (`src/server/modules/auth`, `src/server/modules/audit`, no Next.js imports).
- Added `/health`, `/ready`, `/api/v1/auth/{login,logout,me}`, `/login`, and authenticated empty Lead Intelligence portal shell (`/dashboard`, `/campaigns`, `/plants`, `/leads`, `/review`, `/imports`) with fictional-data banner.
- Verified locally: `pnpm typecheck`, `pnpm lint`, `pnpm test` (10/10 passing), and `pnpm build` succeed.

## In progress
- Milestone 1 deployment: awaiting Neon `DATABASE_URL`, env vars, private GitHub repo, and Vercel connection.

## Next step
- Set git `user.name`/`user.email` (and optionally amend earlier commits).
- Run `pnpm db:migrate` and `pnpm db:seed` against Neon.
- Verify live DB login/logout/CSRF end to end (and in a private window on Vercel).
- Confirm `pg_trgm` extension is available on Neon ahead of Milestone 2.

## Known problems
- Git `user.name` / `user.email` not configured yet; commits currently use a temporary commit-only identity.
- Login rate limiter is in-memory per serverless instance (sufficient for single-demo guard, not distributed).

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
