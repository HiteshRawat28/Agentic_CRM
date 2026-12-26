# Progress

**Current milestone:** 1 (in progress — decisions recorded, scaffolding next)
**Live link:** none yet

## Done
- Documents and mock data added (`9a14c13`).
- Recorded Fast Build decisions and conflict resolutions in `docs/decisions/0001-fast-build-baseline.md`.
- Updated `docs/API_SPEC.md` (process endpoint, removed `product_compatibility`, Zod schemas in `src/lib/schemas`), `docs/SCHEMA_DESIGN.md` (job leasing and review reason fields), and `docs/FLOWS.md` (reason required on every review decision).

## In progress
- Milestone 1: App, database, migrations, demo login, empty shell.

## Next step
- Scaffold Next.js App Router + pnpm, Drizzle schema & migration for `users`, `sessions`, `audit_events`, seed script, env validation, auth/CSRF, health probes, empty shell, smoke tests.

## Known problems
- Git `user.name` / `user.email` not configured yet; commits use a temporary commit-only identity.

## How to run and test
- Not set up yet.
