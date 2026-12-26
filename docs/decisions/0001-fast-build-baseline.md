# 0001 — Fast Build Baseline & Conflict Resolutions

**Date:** 2026-12-26  
**Status:** Accepted

## Precedence
- `docs/BUILD_NOW.md` overrides stack, phase order, and quick start for the hosted Problem 1 demo.
- `docs/FLOWS.md`, `docs/SCHEMA_DESIGN.md`, and `docs/DATA_CONTRACT.md` govern data model, rules, and fixture contracts.
- Earlier proposals in `docs/agentic_crm_project_brief_updated.md`, `docs/PHASES_PROBLEM_1.md`, `docs/SYSTEM_ARCHITECTURE.md`, and `docs/TECHNICAL_ARCHITECTURE.md` are superseded wherever they conflict with the decisions below.

## Stack & Hosting Deviations
| Baseline | Fast Build | Reason |
|---|---|---|
| pnpm monorepo (`apps/web`, `apps/api`, `packages/shared`) | Single Next.js App Router app (`src/`) | Single deployment |
| NestJS API + separate worker process | Route handlers + `src/server/modules/<name>` (no Next.js imports) | Keep logic portable to NestJS later |
| Redis + BullMQ | `discovery_jobs` table + `POST /api/v1/campaigns/:id/process` using `FOR UPDATE SKIP LOCKED` | No extra queue service |
| Docker Compose PostgreSQL | Hosted PostgreSQL (Neon) | Online demo URL |
| OpenAPI generation + `packages/shared` | Zod schemas in `src/lib/schemas` | Less scaffolding for the first demo |
| Multi-user RBAC (`users` + Argon2id) | Env-var demo login mapped to one seeded `users` row (`admin`), constant-time comparison, no Argon2 | Simpler serverless deployment; preserves `sessions.user_id` and `created_by` FKs |

- **Hosting & CI/CD:** Vercel + Neon, connected to a private GitHub repository with auto-deploy.
- **Package manager:** `pnpm` (lockfile committed).
- **Migrations:** Add tables milestone by milestone (Milestone 1: `users`, `sessions`, `audit_events`).
- **Fixtures:** Include `fixtures/` in the server bundle via Next.js tracing config; never import or read `fixtures/ground_truth.json` from app code.

## Product & Rule Decisions
1. **Qualification & scoring:** Company fit is a categorical status (`qualified | needs_review | not_fit | incomplete`), not a 0–100 score. Buying intent and data confidence remain categorical. Predictive-maintenance suitability (`pdm_suitability`) is scored per plant (0–100 with `coverage`, `rangeMax`, and `band`).
2. **Product compatibility removed:** Because product scope is generic predictive maintenance (not one OSWAR product's spec), `product_compatibility` is removed from `docs/API_SPEC.md` and is not emitted in `missing` or assessments. The brief's historical references to product-compatibility scoring are superseded.
3. **Demo auth credential sentinel:** The seeded demo row in `users` keeps `password_hash` non-null with a non-login marker (`!env-auth`). Real login compares `DEMO_LOGIN_EMAIL` and `DEMO_LOGIN_PASSWORD` from environment variables in constant time (`crypto.timingSafeEqual` over SHA-256 digests so lengths never leak).
4. **Every review decision requires a reason:** Duplicate merge/reject, evidence accept/reject, and qualification overrides all require a non-empty reason stored on the record and written to `audit_events`.
5. **Job leasing fields:** `discovery_jobs` adds `payload`, `max_attempts`, `next_run_at`, `locked_at`, and `locked_by` to support `FOR UPDATE SKIP LOCKED` batch processing and retry backoff without Redis.

## Major Library Versions
- Runtime / Package manager: Node `24.22.1`, `pnpm@12.31.0`
- Framework: `next@16.5.3`, `react@19.3.1`, `react-dom@19.3.1`
- Database: `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, `pg@8.23.1`
- Validation: `zod@4.6.7`
- Styling & icons: `tailwindcss@4.3.5`, `lucide-react@1.96.0`
- Tooling & tests: `typescript@5.9.3` (pinned below 6.1 for `eslint-config-next@16.5.3`), `eslint@9.39.5`, `vitest@5.1.2`, `tsx@4.23.16`
