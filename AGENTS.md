# Instructions for any coding agent

## Before doing anything
1. Read `PROGRESS.md`, then `docs/BUILD_NOW.md`.
2. Run `git status`, `git log --oneline -15` and `git diff`. An earlier agent may have stopped mid-task.
3. Read other files in `docs/` as the task needs them: `DATA_CONTRACT.md`, `FLOWS.md`, `SCHEMA_DESIGN.md`, `API_SPEC.md`.
4. Say what is done, what is half done and what you will do next.

## While working
- Work on one milestone at a time, in small steps.
- After each step that works: update `PROGRESS.md`, then commit. Never leave this until the end.
- Record design decisions and deviations in `docs/decisions/`.
- Do not rewrite working code or change the stack without asking.
- Never commit secrets. Never edit `fixtures/ground_truth.json` to make a test pass.
- The app must never read `ground_truth.json`; only tests may.
- Do not build features from `docs/ROADMAP.md` unless asked. Exception: the free-tier Problem 2 voice-agent demo on `/calls` (Gemini Live `gemini-3.8-live` browser demo with server-minted ephemeral tokens, no local services, no audio stored, no paid upgrades) is approved per `docs/decisions/0003-gemini-live-browser-voice-demo.md` and `docs/decisions/0004-free-tier-voice-agent-and-twilio-trial.md`. Outbound phone calls, if enabled after the Twilio trial webhook check, are allowed **only to numbers in `DEMO_CALL_ALLOWLIST`** (never to opted-out numbers, and never using `<Stream>` or `<ConversationRelay>`).
