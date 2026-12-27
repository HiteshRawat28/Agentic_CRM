# Problems 3 to 6 — Demo Guide & Mocked Parts List

> Branch: `problems-3-6` · Decision: [0005-problems-3-6-mock-providers.md](./decisions/0005-problems-3-6-mock-providers.md)  
> All products, prices, discounts, tax rates, pipeline stages, probabilities, and demo story records are **fictional sample data — not approved by OSWAR Teck**.

## 1. Fresh Seed (Idempotent)
```bash
pnpm db:migrate      # applies 0000..0010
pnpm db:seed         # seeds admin user, rule_set v0, Asha prompt, policy, 7 sample stages, 3 sample SKUs
pnpm db:seed:demo    # seeds one complete end-to-end fictional story (safe to re-run)
```

## 2. End-to-End Story Walkthrough (Lead → Payment → Forecast)
Sign in at `/login` using `DEMO_LOGIN_EMAIL` / `DEMO_LOGIN_PASSWORD`, then click through:

1. **Dashboard (`/dashboard`)** — See the **Full-Funnel Overview (Problems 1–6)** strip: Leads, Calls, Customer Replies, Demos (Mock), Orders / POs, Collected Revenue (`₹2,00,000`), and Weighted Forecast (**`rule-based estimate`**).
2. **Lead (`/leads`)** — Open **Aravali Ispat Pvt Ltd** (qualified lead from Problem 1). Click **Account Timeline**.
3. **Unified Account Timeline (`/accounts/[id]`)** — Shows the **browser demo call** with Asha (link to `/calls/[id]`), **stage moves**, and add-note form. Phone calls keep transcripts hidden behind `"Phone call transcripts will be available with an upgraded Twilio account."`
4. **Inbox (`/inbox`)** — Open **Furnace PdM Demo Follow-up (Sample)** (`Mock WhatsApp`):
   - See 24h WhatsApp window status, inbound message, mock outbound reply, and private internal note.
   - Try **Generate AI Summary & Draft** (`CONVERSATION_LLM_MODE=mock` by default; `gemini` never silently falls back).
   - Try **Simulate Inbound Customer Event** with a repeated `idempotencyKey` (dedups to 1 message), `"What is pricing?"` (escalates), or `"Stop messaging me"` (records opt-out & cancels pending tasks).
   - Click **Create Public Link** and open `/chat/<token>` in a private window (no internal notes or CRM data exposed).
5. **Demos (`/demos`)** — Switch between **List View** and **Week View**; see the completed sample demo for Aravali Ispat. Try booking an already-booked slot → rejected (`409`). Mark a test booking **Missed** → auto-creates a follow-up task.
6. **Quotes (`/quotes`)** — Open **`QT-DEMO-2026-0001`** (`v1`, accepted, **₹5,01,500** incl. 18% GST sample).
   - Click **Download PDF** (generated on request, no object storage).
   - Create a new quote with discount > SKU limit → blocked at `pending_discount_approval` until approved.
   - Revise a quote to `v2` → the old `v1` public link (`/q/<token>`) refuses acceptance (`OUTDATED_VERSION`).
7. **Orders & Payments (`/orders`)** — Verify **Buyer PO (`PO-ARA-2026-101`)** and **Sales Order (`SO-DEMO-2026-0001`)** are **separate records**.
   - See **`partially paid`** (`₹2,00,000` paid, `₹3,01,500` remaining).
   - Record the remaining mock payment → transitions to `paid`.
   - Click **Hand Off to Delivery** → schedules expansion (+90 d) and renewal (+330 d) tasks.
8. **Tasks (`/tasks`)** — See follow-up, expansion, and renewal tasks; click **Process due tasks** twice to verify at-most-once execution. Toggle **Policy (`/settings`)** between **Autonomous** and **Copilot**.
9. **Pipeline & Forecast (`/pipeline`)** — Toggle **Columns** / **Table** view:
   - **Aravali Ispat** sits in `Negotiation / PO` (`85%` sample probability).
   - **Vindhya Ispat** sits in `Discovery` flagged **Stalled** (overdue + >7 d idle).
   - Check **By Owner**, **By Region**, and **By Month** tables labelled **`rule-based estimate`**.

## 3. Complete List of Mocked / Sample Parts
| Area | What Is Mocked / Sample |
|---|---|
| Problem 1 discovery | `mock_apollo`, `mock_exa`, `mock_hunter`, Problem 1 `mock_llm` |
| Email & WhatsApp (P3) | `mock_email` and `mock_whatsapp` adapters — zero real emails or WhatsApp messages sent |
| Conversation AI drafts (P3) | `CONVERSATION_LLM_MODE=mock` default (set `gemini` + `GEMINI_API_KEY` for live drafts; errors surface visibly) |
| Calendar & Hosts (P4) | 2 sample hosts, Mon–Sat IST slots, `demo-calendar.invalid` URLs |
| Task Follow-up Dispatch (P4) | Dispatched to `task_deliveries` as `mock_sent` (no real email/WhatsApp) |
| Catalogue & Pricing (P5) | 3 sample SKUs, max discount %, 18% GST — `"sample, not approved by OSWAR Teck"` |
| Payments & E-Sign (P5) | Mock NEFT/UPI/Card ledger (`is_mock: true`), simple buyer accept/reject/request-changes (no real payment or e-signature) |
| Pipeline & Forecast (P6) | 7 sample stages, transitions, probabilities, and weighted `"rule-based estimate"` |
| Voice Phone Transcripts (P2) | Kept in schema; phone UI shows upgrade message (browser transcripts stay visible) |

## 4. Deploying `problems-3-6` as a Vercel Preview (Manual Steps)
1. Push branch: `git push -u origin problems-3-6`.
2. In **Vercel → Project → Settings → Environment Variables**, add:
   - `DATABASE_URL` scoped to **Preview** (`problems-3-6` branch) = your isolated Neon `problems-3-6` branch URL (leave **Production** pointing to `main` DB!).
   - `CRON_SECRET` = any random 32+ char string (for the daily Hobby cron `0 4 * * *` on `/api/v1/tasks/process`).
   - `CONVERSATION_LLM_MODE` = `mock` (or `gemini` if `GEMINI_API_KEY` quota is ready).
3. Open the Vercel Preview URL generated for branch `problems-3-6` and walk through Section 2 above.

## 5. Open Questions for OSWAR Teck (from `PHASES_PROBLEMS_3_6.md`)
Mailbox provider, WhatsApp Business number, demo hosts & working hours, official product catalogue & prices, discount approvers, GST/tax setup, what "send a purchase order" means, sales stages & probabilities, and territory regions.
