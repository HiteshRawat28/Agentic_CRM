# Progress

**Current milestone:** 1 (complete, verified live) — ready to start Milestone 2
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- Documents and mock data added (`9a14c13`).
- Recorded Fast Build decisions and aligned `API_SPEC.md`, `SCHEMA_DESIGN.md`, and `FLOWS.md` (`8637a89`).
- Scaffolded Next.js 16 + TypeScript (strict) + Tailwind 4 + Drizzle + Zod 4 + Vitest 5 with `pnpm@12.31.0` and lockfile (`09e427e`).
- Configured `next.config.ts` to trace `fixtures/` into server routes while excluding `fixtures/ground_truth.json`.
- Created Milestone 1 Drizzle schema (`users`, `sessions`, `audit_events`), generated `src/db/migrations/0000_luxuriant_shard.sql`, and added idempotent `src/db/seed.ts`.
- Implemented constant-time env-var demo login, hashed PostgreSQL sessions, HMAC-derived CSRF token checks, login rate limiting, and audit events (`src/server/modules/auth`, `src/server/modules/audit`, no Next.js imports).
- Added `/health`, `/ready`, `/api/v1/auth/{login,logout,me}`, `/login`, and authenticated empty Lead Intelligence portal shell (`/dashboard`, `/campaigns`, `/plants`, `/leads`, `/review`, `/imports`) with fictional-data banner.
- Connected private GitHub repo (`https://github.com/HiteshRawat28/Agentic_CRM.git`) and deployed to Vercel + Neon.
- Applied Milestone 1 migration to Neon, ran `pnpm db:seed` twice (confirmed idempotent), and confirmed `pg_trgm` `1.6` is available on Neon.
- Verified live deployment end to end:
  - `GET /health` → `200 {"status":"ok"}`
  - `GET /ready` → `200 {"status":"ready","database":"ok"}`
  - `GET /dashboard` unauthenticated → `307 /login`; `GET /login` → `200`
  - `GET /api/v1/auth/me` unauthenticated → `401`
  - `POST /api/v1/auth/login` invalid password → `401`; valid env credentials → `200` with `HttpOnly`, `Secure`, `SameSite=Lax` cookie and CSRF token
  - `GET /dashboard` authenticated → `200` with fictional-data banner and Lead Intelligence nav
  - `POST /api/v1/auth/logout` without CSRF → `403`; with CSRF → `200`, session deleted, `GET /api/v1/auth/me` → `401`
  - `audit_events` recorded `auth.login` and `auth.logout`
- Local checks green: `pnpm typecheck`, `pnpm lint`, `pnpm test` (10/10), `pnpm build`.

## In progress
- Nothing.

## Next step
- Milestone 2: Campaign creation, `discovery_jobs` batch processing (`POST /api/v1/campaigns/:id/process` with `FOR UPDATE SKIP LOCKED`), mock Apollo discovery provider, normalization, and deduplication (tables added milestone by milestone, including `pg_trgm` extension).

## Known problems
- Git `user.name` / `user.email` not configured locally yet; commits use a temporary commit-only identity.
- Login rate limiter is in-memory per serverless instance (sufficient for single-demo guard, not distributed).
- `pg` emits a minor SSL mode deprecation warning (`sslmode=verify-full` recommended in Neon URL later to silence it).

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
