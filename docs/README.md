# OSWAR Teck: Agentic CRM for Sales

A custom-built web portal that finds industrial plants suited to predictive maintenance and manages the sales journey from first contact to renewal.

**Purpose [CONFIRMED]:** an end-to-end project that demonstrates capability and may be implemented in the company if the quality is good.
**Product scope [CONFIRMED]:** generic predictive analysis and maintenance for industrial machinery, not one OSWAR product's specification.
**Data [CONFIRMED]:** mock data and CSV for now, shaped like the real provider APIs (`MOCK_DATA.md`). Where the brief assumes OSWAR product details or live providers, this overrides it.

**Current work:** Problem 1, find and qualify leads (India; steel, automobile and textile manufacturing).
**Status:** Design only. No code exists yet.

## Documents (read in this order)

| # | File | Answers |
|---|---|---|
| 0 | `agentic_crm_project_brief_updated.md` | Why, and the research behind it (add it to the repo) |
| 1 | `README.md` | Where to start, and the rules |
| 2 | `SYSTEM_ARCHITECTURE.md` | What the system is made of |
| 3 | `TECHNICAL_ARCHITECTURE.md` | How to build it |
| 4 | `FLOWS.md` | How work moves through it |
| 5 | `SCHEMA_DESIGN.md` | What is stored |
| 6 | `API_SPEC.md` | How frontend and backend talk |
| 7 | `PHASES_PROBLEM_1.md` | What to build, in what order |
| 8 | `MOCK_DATA.md` | What the fixtures mimic |
| 9 | `DATA_CONTRACT.md` | Field names, lookup keys, expected CSV results |
| 10 | `BUILD_NOW.md` | **Start here for the first hosted demo** |
| 11 | `ROADMAP.md` | Later features |

## Precedence when documents disagree
For the first demo, `BUILD_NOW.md` overrides stack, phase order and quick start. Otherwise:
1. Section 17 of the project brief (custom build, delivery strategy).
2. The CONFIRMED statements below and in these documents.
3. The rest of the brief.

Report any conflict you find instead of silently picking a side.

## Status labels
- **[CONFIRMED]**: stated in the problem statement or confirmed by the project owner.
- **[PROPOSED]**: a design default. It may be changed, with an entry in the decision log.
- **[OPEN]**: unknown. Do not invent a value.

Unlabelled technical detail in these documents is [PROPOSED].

## The six problems
1. Find and qualify leads **(current)**
2. AI voice calls
3. Conversations (email, WhatsApp, web chat)
4. Follow-ups and demos
5. Quotes, orders, payments, delivery handoff, renewals
6. Pipeline and forecasting

## Rules for the coding agent
1. Build our own CRM. Never fork, embed or depend on Twenty, Frappe, Odoo, Salesforce, HubSpot or similar.
2. Work one phase at a time from `PHASES_PROBLEM_1.md`. Stop and report at the end of each phase.
3. Do not build Problems 2-6 or ML scoring.
4. Never send a call, email or message. Problem 1 has no outreach.
5. Never invent company facts, product capabilities, prices, territories or contact details.
6. The LLM only extracts and summarises. It never writes canonical records directly, merges records or decides qualification.
7. Do not say a provider integration works unless a real call succeeded. Label mocks as mocks.
8. Check current provider documentation before writing an adapter.
9. Use current stable library versions, commit the lockfile and record major versions in the decision log.
10. Record every deviation in `docs/decisions/`.

## Quick start (target; Phase 0 must make this true)
```bash
cp .env.example .env
docker compose up -d        # PostgreSQL + Redis
pnpm install
pnpm db:migrate
pnpm db:seed                # demo users, rule set, fixtures
pnpm dev                    # web, api, worker
pnpm test
```
The app must run fully with `PROVIDER_MODE=mock` and no API keys.
