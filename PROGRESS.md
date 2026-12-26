# Progress

**Current milestone:** Problem 2 voice demo (Decision 0003) — Step B complete locally; waiting to prove one spoken exchange on Vercel before adding Postgres saving (Step C)
**Live link:** https://agentic-crm-nu.vercel.app/calls

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and pushed to `origin/main`.
- **Decision 0003 & SDK setup** (`18c6b95`): recorded replacement of decision 0002 (local LiveKit stack) for the demo, updated `AGENTS.md`, installed `@google/genai@3.12.0`.
- **Step B — Browser-to-Google Live voice exchange (preview, no DB saving yet)** (commit below):
  - `src/server/modules/calls/config.ts`: `gemini-3.8-live` (`v1beta`), system instruction (AI from OSWAR Teck, asks if they have a minute, one short question at a time about machines/downtime, no invented product facts), and 4 tool declarations (`saveInsight`, `requestTransfer`, `recordOptOut`, `endCall`).
  - `src/server/modules/calls/token.ts`: single-use ephemeral token minter locking `model`, `systemInstruction`, `responseModalities: [AUDIO]`, `inputAudioTranscription`, `outputAudioTranscription`, and `tools` into `liveConnectConstraints` (omits `thinkingLevel` per `ai.google.dev` docs).
  - `POST /api/v1/calls/token`: session + CSRF protected, validates `accountId` exists in Postgres, returns `503` if `GEMINI_API_KEY` is missing, never exposes the API key.
  - `src/lib/voice-audio.ts`: WebAudio 16 kHz mono PCM16 capture + 24 kHz interruptible playback (no audio stored).
  - `/calls` (`src/app/(portal)/calls/page.tsx`, `src/components/calls-client.tsx`) + sidebar link: shows **`DEMO: NO PHONE CALL PLACED`**, account dropdown, fictional contact input, Start/End call, live input/output transcript, in-memory tool event preview.
  - Updated `.env.example` (`GEMINI_API_KEY=`) and `tests/safety.test.ts` (narrow allowlist for `/api/v1/calls/` per Decision 0003).
  - Local checks green: `pnpm typecheck`, `pnpm lint`, `pnpm test` (**11 files, 39/39**), `pnpm build`.

## In progress
- Waiting for `GEMINI_API_KEY` in Vercel env vars + `git push` + one proven spoken exchange on `https://agentic-crm-nu.vercel.app/calls`.

## Next step
- **Step C (after one spoken exchange is confirmed live):** add Drizzle migration for `voice_calls`, `voice_call_transcripts`, `voice_call_insights`, `voice_opt_outs`; persist calls, transcripts, insights, and summary; enforce server-side opt-out blocking before minting tokens; show call history on `/calls`.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- `GEMINI_API_KEY` is not yet set in local `.env` or Vercel (needed to test live token minting and spoken exchange).
- No DB saving yet for calls/transcripts/insights/opt-outs (intentionally deferred to Step C until one live exchange is proven).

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
