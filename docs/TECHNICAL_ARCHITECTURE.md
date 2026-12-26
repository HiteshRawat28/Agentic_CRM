# Technical Architecture

## 1. Stack
TypeScript (strict) everywhere. Next.js, NestJS, PostgreSQL 15 or later with `pg_trgm`, Drizzle, Redis + BullMQ, Zod, pnpm workspaces.
Tests: Vitest for unit and integration (real PostgreSQL and Redis), Playwright for one end-to-end path.

## 2. Repository layout
```
apps/
  web/                 Next.js UI
  api/
    src/main.ts        HTTP entrypoint
    src/worker.ts      worker entrypoint
    src/modules/<name>/  controller, service, repository, tests
    src/providers/<name>/  adapter, mapper, fixtures
    src/db/            Drizzle schema, migrations, seed
packages/
  shared/              Zod schemas, enums, DTO types
docs/
```
Controllers validate and call services. Services hold business rules. Repositories hold SQL.

## 3. Provider adapters
```ts
type Outcome<T> =
  | { ok: true; data: T; usage: { units?: number; requestId?: string } }
  | { ok: false; kind: 'rate_limited' | 'timeout' | 'auth' | 'quota'
        | 'invalid_response' | 'upstream'; retryAfterMs?: number };

interface CompanyDiscoveryProvider {
  searchCompanies(f: CompanyFilters, cursor?: string): Promise<Outcome<Page<RawCompany>>>;
  enrichCompany(i: CompanyRef): Promise<Outcome<RawCompany>>;
}
interface ContactDiscoveryProvider {
  searchContacts(i: ContactSearch, cursor?: string): Promise<Outcome<Page<RawContact>>>;
  enrichContact(i: ContactRef): Promise<Outcome<RawContact>>;
}
interface WebResearchProvider {
  search(q: string, limit: number, ctx?: { domain?: string; providerId?: string }):
    Promise<Outcome<SearchHit[]>>;   // mocks use ctx to find the fixture
  getContent(urls: string[]): Promise<Outcome<WebPage[]>>;
}
interface EmailVerificationProvider {
  verifyEmail(email: string): Promise<Outcome<EmailResult>>;
}
```
- **Mock first:** mock adapters read the files described in `MOCK_DATA.md`. Raw bodies go through the same Zod schemas and mappers as live responses. Timeout is simulated by configuration.
- The `LlmProvider` also has a mock that returns `llm/extractions`; excerpt validation still runs.
- Apollo company search filters by headquarters location, so do not rely on it to find plants by city. Use research evidence for plant location.
- Validate every external response with Zod, then map to internal DTOs.
- **Waterfall:** ordered list per field; stop at the first acceptable result.
- Initial candidates: Apollo (companies, people), Exa (web), Hunter (verification).

## 4. Queues
| Queue | Job |
|---|---|
| discovery | One provider search page |
| import | One CSV file, in batches |
| research | Evidence for one account |
| contacts | Search or enrich for one account |
| verification | One contact point |
| qualification | Assess one account |

- Job key: `type:campaign:target:provider:page`, unique in `discovery_jobs.idempotency_key`. BullMQ IDs must not contain `:`, so use a hash of the key as `jobId`.
- Commit the `discovery_jobs` row first, then enqueue. A periodic sweeper enqueues rows left `pending` (covers a crash between the two).
- Retry `rate_limited`, `timeout`, `upstream`: 5 attempts, exponential backoff with jitter, honouring `retryAfterMs`. Do not retry `auth` or `quota`; fail and show it.
- A retry after a crash can repeat a paid call. Save the raw result (if terms allow) before further processing, and reuse it on retry.
- Rate limits are set per provider in configuration.

## 5. Budget control
Each campaign has `maxCompanies`, `maxContactsPerAccount` and `maxProviderCalls`. Reserve a call with an atomic counter update before making it. At the limit, stop creating jobs and report `budget_exhausted`. Never hard-code credit prices.

## 6. Normalization
- **Name:** Unicode NFKC, lowercase, `&` to `and`, strip punctuation and legal suffixes (pvt, private, ltd, limited, llp). Keep the original.
- **Domain:** lowercase host without scheme, `www` or path. Ignore free mail domains and directory sites.
- **Phone:** E.164, default region IN. If unparseable, keep raw and leave normalized null.
- **CIN:** uppercase; validate the 21-character format.
- **Place:** controlled list of Indian states and union territories.

## 7. LLM extraction
- Behind an `LlmProvider` interface; vendor **[OPEN]**.
- Input: retrieved page text and a fixed schema. Output: claims, each with `field`, `value`, `excerpt`, `sourceUrl`, `direct | inferred`.
- Validate with Zod and **reject any claim whose excerpt is not found in the source text** (after whitespace normalization).
- Web text is untrusted. The extraction call has no tools and no write access.
- Store model, prompt version and schema version.

## 8. Security
- Email and password with Argon2id; server-side sessions in an HttpOnly, Secure, SameSite=Lax cookie.
- CSRF token on state-changing requests. Login rate limit.
- Role checks in API guards.
- CSV: 5 MB and 5,000 row limit; escape formula prefixes (`= + - @`) on export.
- Secrets only in environment variables.

## 9. Environment
```
DATABASE_URL=  REDIS_URL=  SESSION_SECRET=
PROVIDER_MODE=mock          # mock | live
APOLLO_API_KEY=  EXA_API_KEY=  HUNTER_API_KEY=  LLM_API_KEY=
```
Validate at startup. In live mode, a missing key disables that provider with a visible message.

## 10. Observability and tests
Structured logs with request, campaign and job IDs; no personal data. `/health` and `/ready`. Provider usage table.
Required tests: duplicate import, missing fields, invalid response, rate limit, timeout, retry, partial failure, false match, unknown intent, low confidence, excerpt mismatch, role permissions.

## 11. Switching the LLM provider
Settings: `LLM_PROVIDER` (mock | gemini | anthropic | openai), `LLM_MODEL`, `LLM_API_KEY`. Each provider is one adapter behind `LlmProvider`, so moving from a free tier to a paid one is a config change plus a restart. Keys stay on the server. Run the extraction tests after switching. Check a free tier's data terms before sending real contact data.
