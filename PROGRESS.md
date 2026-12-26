# Progress

**Current milestone:** Problem 2 voice demo (Decision 0003) — Step A complete (docs + `@google/genai@3.12.0`); Step B (ephemeral token + `/calls` live exchange) next
**Live link:** https://agentic-crm-nu.vercel.app/login

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and pushed to `origin/main`.
- **Decision 0003 & SDK setup** (commit below):
  - Checked live `ai.google.dev` Gemini Live docs (`gemini-3.8-live`, `v1beta` `BidiGenerateContent`, `/v1beta/auth_tokens`, `liveConnectConstraints`).
  - Created `docs/decisions/0003-gemini-live-browser-voice-demo.md` replacing decision 0002 (local LiveKit stack) for the demo.
  - Updated `AGENTS.md` to approve the browser-only Problem 2 voice demo on `/calls`.
  - Installed `@google/genai@3.12.0` (`pnpm-workspace.yaml` sets `protobufjs: false`).

## In progress
- Step B: Authenticated ephemeral token route + `/calls` browser-to-Google spoken exchange (no DB saving yet until one spoken exchange is proven on Vercel).

## Next step
- Prove one spoken exchange on `https://agentic-crm-nu.vercel.app/calls` with `GEMINI_API_KEY` set in Vercel.
- Then Step C: Add Postgres saving (`voice_calls`, transcript, insights, summary, opt-out enforcement) and persist tool actions.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- Vercel (`iad1`) ↔ Neon (`ap-southeast-1`) cross-region latency makes unbatched campaign processing slow (step-by-step fix guide provided earlier).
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
