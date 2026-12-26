# System Architecture

## 1. Goal
One portal where an AI sales agent does routine sales work under company rules and people handle exceptions. **[CONFIRMED]**

Modes **[CONFIRMED]**: *Autonomous Sales Agent* (default) and *Sales Copilot* (a person approves actions). Problem 1 performs no external sales actions, so the mode switch takes effect from Problem 2.

## 2. Context
```mermaid
flowchart LR
  U[Admin / Manager / Sales rep] --> P[OSWAR CRM portal]
  P --> D[Company and people data providers]
  P --> W[Web research provider]
  P --> V[Email verification provider]
  P --> L[LLM API]
  S[CSV and manual entry] --> P
  P -. later .-> C[Voice, email, WhatsApp, chat, calendar]
```

## 3. Containers
```mermaid
flowchart TB
  WEB[Web app: Next.js] -->|REST| API[API: NestJS modular monolith]
  API --> PG[(PostgreSQL)]
  API --> R[(Redis / BullMQ)]
  R --> WK[Worker process, same codebase]
  WK --> PG
  WK --> AD[Provider adapters]
  AD --> EXT[External APIs or mocks]
```
- The browser talks only to our API. Provider keys stay on the server.
- PostgreSQL is the only system of record. Redis holds queue state and can be rebuilt.
- Long-running work never runs inside a web request.

## 4. Modules (Problem 1)
| Module | Responsibility |
|---|---|
| auth | Login, sessions, roles |
| campaigns | Campaign setup, limits, progress |
| imports | CSV and manual intake |
| providers | Adapters, quotas, usage and cost log |
| accounts | Companies, facilities, contacts, relationships |
| research | Web content, fact extraction, evidence |
| dedup | Normalization, matching, merge and unmerge |
| qualification | Rule sets, assessments, leads |
| review | Human review queue |
| suppression | Do-not-contact list |
| audit | Record of material actions |

A module uses another module through its service, not by writing its tables.

## 5. Extension points for later problems
Do not build these now. Keep the stable IDs they will attach to.

| Later module | Attaches to | Needs from Problem 1 |
|---|---|---|
| Voice (P2) | contact, account | Phone, verification status, suppression |
| Conversations (P3) | account, contact | Canonical identity |
| Follow-ups and demos (P4) | lead, contact | Owner, status |
| Quotes and orders (P5) | account, opportunity | Qualified account |
| Pipeline and analytics (P6) | lead, opportunity | Owner, region, timestamps |
| Sales agent | all, through services | Backend-enforced rules |

`leads` (candidates) and `opportunities` (real deals) stay separate. Opportunities are not created in Problem 1.

## 6. Qualities
- **Traceability:** every material fact has a source and date.
- **Safety:** rules are enforced in the backend, not in prompts or the UI.
- **Idempotency:** a retry never duplicates records; avoid repeat paid calls.
- **Partial failure:** one failed company does not fail a campaign.
- **Privacy:** store only needed contact fields; never log emails or phones in plain text.
- **Scale [OPEN]:** design assumption is under 10 users, 10,000 accounts and 50,000 contacts.

## 7. Deployment [OPEN]
Local development uses Docker Compose for PostgreSQL and Redis. Production needs a persistent worker process; a request-scoped serverless function is not enough.

## 8. Decisions
| Decision | Status |
|---|---|
| Custom-built CRM | Confirmed |
| India; steel, automobile, textile | Confirmed |
| Next.js, NestJS, PostgreSQL, Drizzle, BullMQ | Working baseline (brief 17.1) |
| Modular monolith, no microservices | Proposed |
| Rule-based qualification, ML later | Proposed |
| Generic predictive-maintenance fit, not one product's specification | Confirmed |
| Mock data and CSV until further notice | Confirmed |
| Rank plants with a configurable suitability score | Proposed |
| Apollo, Exa, Hunter | Candidates, not validated for India |
