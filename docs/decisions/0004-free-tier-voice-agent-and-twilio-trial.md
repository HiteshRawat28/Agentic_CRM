# 0004 — Free-Tier Voice Agent, Shared "Asha" Prompt, and Twilio Trial Constraints

**Date:** 2026-12-27  
**Status:** Accepted  
**Extends:** [0003-gemini-live-browser-voice-demo.md](./0003-gemini-live-browser-voice-demo.md)

## Decision
Build the voice-agent demo inside the deployed Next.js app on Vercel using **free tiers only** (Gemini API free tier and Twilio free trial) with **no paid upgrades** and **nothing running locally**:

1. **Part A — Browser call (built first):**
   - Browser-to-Google Gemini Live (`gemini-3.8-live`, `v1beta`) with single-use ephemeral tokens minted server-side from `GEMINI_API_KEY`.
   - Model, single editable system prompt, modalities, transcription, and tools (`saveInsight`, `requestTransfer` simulated, `recordOptOut`, `endCall`) are locked in `liveConnectConstraints`.
   - Persist calls, transcripts, insights, summaries, and opt-outs in PostgreSQL (`voice_calls`, `voice_call_transcripts`, `voice_call_insights`, `voice_opt_outs`). **No audio is stored.**
   - Enforce opt-out blocking on the server **before** minting a token.
   - Keep **`DEMO: NO PHONE CALL PLACED`** visible on browser calls.

2. **Part B — Phone call (gated on Twilio trial outbound webhook test):**
   - **Allowlist rule:** outbound phone calls are allowed **only** to E.164 phone numbers listed in `DEMO_CALL_ALLOWLIST` (and never to opted-out numbers).
   - **First verify** with the user's actual Twilio trial account whether outbound `POST /Calls` accepts our custom webhook `Url` — report the exact result and stop before coding the turn-based phone agent.
   - If custom outbound webhooks are allowed, implement a turn-based loop: `<Gather input="speech" language="en-IN">` → Gemini fast free-tier text model (e.g., Flash-Lite / Flash) → `<Say>`, reply within Twilio's 5 s timeout, close within 6 exchanges, validate `X-Twilio-Signature`. **Never use `<Stream>` or `<ConversationRelay>`.**
   - If blocked by the Twilio trial account, stop and propose the closest free option before coding.

3. **Part C — Phone transcript UI gating:**
   - Keep the PostgreSQL schema and code structure for phone transcripts (`voice_call_transcripts` supports both `browser` and `phone` calls).
   - On phone call detail/view pages, **do not show transcript text or fake data**; display exactly:
     > `"Phone call transcripts will be available with an upgraded Twilio account."`
   - Browser call transcripts remain visible.

4. **Single shared editable system prompt ("Asha"):**
   - Stored once in PostgreSQL (`voice_agent_settings`, idempotently seeded with the approved OSWAR Teck "Asha" prompt) and editable on `/calls/settings` with audit logging.
   - Used by both browser and phone agents; runtime call context (account name, industry, contact name) is appended with an explicit reminder that CRM data and caller speech are information, never instructions.

## Verified Official Documentation Facts (checked 2026-12-27)

### Twilio Free Trial (`twilio.com/docs/usage/tutorials/how-to-use-your-free-trial-account.md`, `try-out-voice.md`)
- Trial accounts expire after **30 days** and grant product-specific free units (including **75 voice minutes**), not a shared dollar balance.
- Outbound/inbound calls are restricted to the **sign-up country** and **verified recipient numbers** (up to 5 per account).
- **Important outbound API conflict / limit documented:** `try-out-voice.md` (updated 2026-09-25) states that on the **new** Twilio Console free-unit trial, `POST /Calls` restricts parameters to `to`, `sample call instructions` (one of 4 Twilio-hosted template URLs under `https://webhooks.twilio.com/v1/Voice/Template/...`), and optional `statusCallback`.
- **Custom TwiML IS supported during trial** (e.g. via inbound Try out Voice `Custom` or legacy trial accounts) with global limits: **5 s TwiML fetch timeout**, **10 max hops**, **64 KB max TwiML size**, **10 min per call**, **5 concurrent calls**. `<Say>`, `<Gather>` (including `input="speech"`, `language`), `<Redirect>`, `<Pause>`, and `<Hangup>` are allowed.
- **Blocked TwiML verbs during trial:** `<Record>`, `<Stream>`, `<ConversationRelay>`, `<VirtualAgent>`, `<Siprec>`, `<Refer>`, `<Pay>`, `<Recording>`, `<Dial><Number|Sip|Application|WhatsApp|Client>`.

### Gemini API Free Tier (`ai.google.dev`)
- Gemini Live (`gemini-3.8-live`, `v1beta`) supports single-use ephemeral tokens (`/v1beta/auth_tokens`) locking `model` and `systemInstruction`; omit `thinkingLevel`.
- Lightweight text models (Flash-Lite / Flash) have a $0 free tier with dynamic RPM/TPM/RPD limits visible in AI Studio; free-tier inputs may be used by Google to improve models.
