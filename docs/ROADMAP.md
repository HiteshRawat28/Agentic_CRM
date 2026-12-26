# Roadmap: other features

Not part of the current build. The design leaves room for them.

| Feature | Builds on | Adds |
|---|---|---|
| P2 AI voice calls | contacts, suppressions | calls, consent records, handoff |
| P3 Email, WhatsApp, web chat | accounts, contacts | conversations, messages |
| P4 Follow-ups and demos | leads, owners | tasks, meetings |
| P5 Quotes to renewals | qualified accounts | opportunities, quotes, orders, payments |
| P6 Pipeline and forecasting | leads, opportunities | stages, forecasts |
| Sales agent, Copilot and Autonomous modes | all services | tool calls, approvals, audit |
| Your own features | (to be listed) | |

## Rules for adding a feature
1. New folder under `modules/`, with its own tables and migrations.
2. Reuse `accounts`, `facilities`, `contacts` and `leads`. Never copy customers into new tables.
3. Call other modules through their services.
4. External services go behind an adapter with a mock.
5. Anything that contacts a person checks consent and suppression in the backend.
6. Log agent and user actions in `audit_events`.
7. Before coding, write `PHASES_<FEATURE>.md`: scope, non-goals, data, API, acceptance checks.
