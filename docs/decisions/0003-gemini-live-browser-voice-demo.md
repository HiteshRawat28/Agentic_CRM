# 0003 — Gemini Live Browser Voice Demo (Replaces Decision 0002 for the Demo)

**Date:** 2026-12-26  
**Status:** Accepted  
**Supersedes:** Decision 0002 (local LiveKit stack) for the hosted demo. *(Note: no `0002` file is currently committed in `docs/decisions/`; this records the owner's decision to replace the planned local LiveKit voice stack for the demo.)*

## Decision
Build the minimal Problem 2 voice-call demo directly inside the deployed Next.js app on Vercel — **nothing runs locally** — using a **browser-to-Google** WebSocket connection to **Gemini Live API** with short-lived **ephemeral tokens**.

## Verified Gemini Live API Facts (`ai.google.dev`, checked 2026-12-26)
- **Model:** `gemini-3.8-live` (turn-based dialogue with barge-in over `BidiGenerateContent` WebSocket; omit `thinkingLevel`, which is not supported on this model).
- **API version:** `v1beta` (`httpOptions: { apiVersion: "v1beta" }`) for both `/v1beta/auth_tokens` and `BidiGenerateContent`.
- **Ephemeral tokens:** minted server-side by an authenticated route using `GEMINI_API_KEY` via `@google/genai` `authTokens.create({ config: { uses: 1, expireTime, newSessionExpireTime, liveConnectConstraints } })`.
  - Lock `model` (`gemini-3.8-live`), `systemInstruction`, `responseModalities: ["AUDIO"]`, `inputAudioTranscription`, `outputAudioTranscription`, and `tools` into `liveConnectConstraints` on the server so the browser cannot alter the model or instructions.
  - `GEMINI_API_KEY` never leaves the server; the browser receives only the single-use ephemeral `token.name`.
- **Audio format:** browser captures 16 kHz mono 16-bit PCM (`audio/pcm;rate=16000`) via `sendRealtimeInput`; Gemini responds with 24 kHz mono 16-bit PCM plus `inputTranscription` and `outputTranscription` text. **No audio is stored.**
- **SDK:** `@google/genai@3.12.0` (recorded in `pnpm-lock.yaml`).

## Scope & Safety
- `/calls` page inside the authenticated portal; always displays **`DEMO: NO PHONE CALL PLACED`**.
- Pick an existing account, enter a fictional contact name, start and end a call.
- Agent identifies itself as an AI from OSWAR Teck, asks if the person has a minute, asks one short question at a time about machines and downtime, and invents no product facts.
- Tools: `saveInsight`, `requestTransfer` (simulated), `recordOptOut`, `endCall`.
- Persist calls, transcripts, insights, and summary to PostgreSQL (`voice_calls`, `voice_call_transcripts`, `voice_call_insights`, `voice_opt_outs`). Opted-out contacts cannot be called again (enforced on the server before minting a token).
- Skipped for this demo: LiveKit, Copilot approvals, scripted scenarios, real telephony, audio storage.

## Rollout Order
1. Record decision `0003` and update `AGENTS.md`.
2. Prove one spoken browser-to-Google exchange on the deployed Vercel site (ephemeral token route + minimal `/calls` page).
3. Add Postgres persistence (`voice_calls`, transcript, insights, summary, opt-out blocking) and tool handling.
