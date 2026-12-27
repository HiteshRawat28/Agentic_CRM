# Progress

**Current milestone:** Problem 2 free-tier voice agent (Decision 0004) — Part A (Postgres persistence + editable "Asha" prompt) & Part C transcript gating structure
**Live link:** https://agentic-crm-nu.vercel.app/calls

## Done
- **Problem 1 Fast Build (Milestones 1–7)** (`9a14c13`..`caf999c`): complete and pushed to `origin/main`.
- **Decision 0003 & SDK setup** (`18c6b95`): recorded replacement of decision 0002 (local LiveKit stack) for the demo, updated `AGENTS.md`, installed `@google/genai@3.12.0`.
- **Step B — Browser-to-Google Live voice exchange (preview)** (`aacf28a`): ephemeral token route, `gemini-3.8-live` (`v1beta`), WebAudio capture/playback, `/calls` UI.
- **Decision 0004 — Free-tier voice agent & Twilio trial docs** (commit below):
  - Verified official Twilio free-trial docs (`how-to-use-your-free-trial-account.md`, `try-out-voice.md` updated 2026-09-25): 75 voice minutes, 5 s TwiML fetch timeout, custom TwiML allowed (`<Say>`, `<Gather>`, `<Redirect>`, `<Hangup>`), `<Stream>`/`<ConversationRelay>`/`<Record>` blocked, and new free-unit trial outbound `POST /Calls` documents restriction to Twilio template URLs (must be tested with real trial account before building Part B).
  - Updated `AGENTS.md` to enforce `DEMO_CALL_ALLOWLIST` for any outbound phone calls.
  - Updated `.env.example` with optional Twilio trial + `DEMO_CALL_ALLOWLIST` placeholders.

## In progress
- **Part A & C structure:** PostgreSQL schema (`voice_agent_settings`, `voice_calls`, `voice_call_transcripts`, `voice_call_insights`, `voice_opt_outs`), single editable "Asha" prompt settings page (`/calls/settings`), server-side opt-out blocking, call history + `/calls/[id]` detail page with phone transcript upgrade message.

## Next step
- Finish Part A & C, verify against tests + Neon migration + build, commit, and stop for user testing.
- **Part B (gated):** once user supplies Twilio trial credentials & verified `DEMO_CALL_ALLOWLIST` number, test whether outbound `POST /Calls` accepts our custom webhook URL, report result, and stop.

## Known problems
- GitHub HTTPS push prompts for credentials in this non-interactive shell; user must run `git push`.
- `GEMINI_API_KEY`, `TWILIO_*`, and `DEMO_CALL_ALLOWLIST` are not set in local `.env` yet.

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
