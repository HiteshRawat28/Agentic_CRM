# Progress

**Current milestone:** Problem 2 free-tier voice agent (Decision 0004) — **Part A & Part C structure complete locally (Neon migrated & verified)**; stopping for testing before Part B
**Live link:** https://agentic-crm-nu.vercel.app/calls

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and pushed to `origin/main`.
- **Decision 0003 & SDK setup** (`18c6b95`): recorded replacement of decision 0002 (local LiveKit stack) for the demo, updated `AGENTS.md`, installed `@google/genai@3.12.0`.
- **Step B — Browser-to-Google Live voice exchange (preview)** (`aacf28a`): ephemeral token route, `gemini-3.8-live` (`v1beta`), WebAudio capture/playback, `/calls` UI.
- **Decision 0004 — Free-tier voice agent & Twilio trial docs** (`a16d77f`): verified official Twilio trial docs (`how-to-use-your-free-trial-account.md`, `try-out-voice.md` updated 2026-09-25), updated `AGENTS.md` to enforce `DEMO_CALL_ALLOWLIST`, updated `.env.example`.
- **Part A & Part C structure — Postgres persistence, shared "Asha" prompt settings, opt-out blocking, phone transcript gating** (commit below):
  - Migration `0005_sloppy_joseph.sql` applied to Neon: `voice_agent_settings`, `voice_calls`, `voice_call_transcripts`, `voice_call_insights`, `voice_opt_outs`.
  - `src/db/seed.ts`: idempotently seeds the exact approved `"Asha"` system prompt in `voice_agent_settings`.
  - `src/server/modules/calls/`: `config.ts` (exact `"Asha"` prompt, context sanitization, `PHONE_TRANSCRIPT_UPGRADE_MESSAGE`), `settings.ts`, `service.ts` (opt-out lookup, call create/complete, tool persistence with honest simulated `requestTransfer`, N+1-free call history, server-side phone transcript hiding), `token.ts`.
  - API routes: `GET /api/v1/calls`, `GET/PUT /api/v1/calls/settings`, updated `POST /api/v1/calls/token` (blocks opted-out contacts **before** minting token, reads shared prompt from DB, creates `voice_calls` row), `GET /api/v1/calls/[id]`, `POST /api/v1/calls/[id]/tools`, `POST /api/v1/calls/[id]/complete`.
  - UI pages: updated `/calls` (`DEMO: NO PHONE CALL PLACED`, live tool persistence, summary save, Call History & Opted-Out Contacts), new `/calls/settings` (editable single shared `"Asha"` prompt with Reset to Default & audit log), new `/calls/[id]` (browser transcript shown; phone calls show exact message `"Phone call transcripts will be available with an upgraded Twilio account."`).
  - Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (**11 files, 41/41**), `pnpm build`, and targeted Neon DB integration smoke test (`NEON_INTEGRATION_OK`, synthetic rows cleaned up).
- **Part B probe — Twilio trial outbound webhook test (uses Vercel env vars)** (commit below):
  - `src/server/modules/calls/twilio.ts`: strict E.164 `DEMO_CALL_ALLOWLIST` parser, constant-time `X-Twilio-Signature` HMAC-SHA1 validator, and `runTwilioWebhookProbe`.
  - `POST /api/v1/calls/twilio-probe`: session + CSRF protected, checks `DEMO_CALL_ALLOWLIST` (`403`) and `voice_opt_outs` (`409`), places **one** probe call pointing to `/api/v1/calls/twilio-probe/twiml`, returns only sanitized HTTP status/code/message.
  - `POST /api/v1/calls/twilio-probe/twiml`: validates `X-Twilio-Signature`, returns static `<Say>` + `<Hangup/>` (no `<Stream>`, `<ConversationRelay>`, or `<Gather>`).
  - `TwilioProbeCard` on `/calls`: lets the user run the probe using Vercel server env vars with no local `.env` secrets required.
  - Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (**12 files, 44/44**), `pnpm build`.

## In progress
- **Waiting for user to push & click `Run Webhook Probe` on `/calls`**, then share the exact Twilio HTTP status/code so we can confirm whether Part B can use a custom outbound webhook `Url`.

## Next step
- **Part B decision (after probe result):**
  - If accepted (`201`): build turn-based `<Gather speech>` (`en-IN`) → Gemini free-tier text model → `<Say>` (≤ 5 s reply, ≤ 6 exchanges, `X-Twilio-Signature`, `DEMO_CALL_ALLOWLIST`, `voice_opt_outs`, shared **Asha** prompt, phone transcripts hidden behind upgrade message).
  - If rejected (`400`): record exact error in `docs/decisions/0004` and propose closest free alternative before coding.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- `GEMINI_API_KEY`, `TWILIO_*`, and `DEMO_CALL_ALLOWLIST` are not set in local `.env` yet (must be set in Vercel for live calls).
- Live spoken audio exchange on Vercel has not yet been tested end-to-end (waiting for `GEMINI_API_KEY` + `git push`).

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
