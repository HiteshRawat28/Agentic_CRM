# Problem 1 Phases: Find and Qualify Leads

Do the phases in order. A phase is complete only when its "Done when" checks pass, tests are green and the documents are updated. Then stop and report: what was built, what was tested, what is mocked, open issues.

All phases except the optional live track need no paid API or LLM key.

## Phase 0: Project setup
- [ ] Inspect the repository; create the pnpm workspace.
- [ ] web, api and worker apps; shared package.
- [ ] Docker Compose (PostgreSQL, Redis), env validation, lint, type check, CI.
- [ ] Add the project brief and these documents to `docs/`; keep the mock data in `fixtures/`.

**Done when:** a fresh clone starts with the README commands, and `/health` and `/ready` pass.

## Phase 1: Foundation
- [ ] Migrations for users, sessions, audit, accounts, facilities, contacts, account_contacts.
- [ ] Login, roles, CSRF.
- [ ] Portal shell with Lead Intelligence navigation.
- [ ] Manual create, view and edit for companies, plants and contacts.

**Done when:** a user adds one company with two plants and two contacts; forbidden role actions are refused; changes appear in audit.

## Phase 2: Campaigns and jobs
- [ ] Campaign, job, source record and usage tables.
- [ ] Campaign form and progress page.
- [ ] Mock discovery provider reading `apollo/organization_search` and `organization_enrich`; worker, retries, sweeper, call budget, cancel.

**Done when:** a mock campaign for each of the three industries finishes; simulated timeout and rate limit recover; killing the worker mid-run creates no duplicates.

## Phase 3: Import and deduplication
- [ ] CSV upload, mapping, preview, error report.
- [ ] Normalization and matching rules (FLOWS section 4).
- [ ] Duplicate review, merge and revert.

**Done when:** importing the same file twice adds nothing; a labelled false-match set produces no automatic merge; a merge can be reverted.

## Phase 4: Evidence, qualification, review (first milestone)
- [ ] Evidence, rule sets, leads, assessments, suppressions.
- [ ] Manual evidence entry and accept or reject.
- [ ] Rule set v0, priority, override.
- [ ] Facility assets, suitability score, ranked plant list.
- [ ] Prospect list, lead detail, review queue, dashboard counts.

**Done when:** campaign to reviewed lead works end to end using mock companies, CSV and manually entered evidence; every status shows reasons; unknown intent is not shown as negative; a Playwright test covers the path.

## Phase 5: Research and extraction (mock)
- [ ] Mock web research and mock LLM extraction adapters.
- [ ] Excerpt check, evidence storage, conflict detection.

**Done when:** each extracted fact opens its source; the injection page changes nothing; the conflict case reaches review; fit and suitability match `ground_truth.json` for every mock company.

## Phase 6: Decision-makers and verification (mock)
- [ ] People search for companies that are qualified or need review.
- [ ] Selective enrichment within limits.
- [ ] Mock verification; contact relevance.

**Done when:** contacts link to the right company and plant; `accept_all` and `unknown` never show as verified; no enrichment happens for not_fit companies.

## Phase 7: Quality and demo readiness
- [ ] Accuracy report against `ground_truth.json`.
- [ ] Clear empty, loading, partial and error states.
- [ ] Seeded demo and a 5-minute walkthrough: campaign, progress, ranked plants, evidence, review.

**Done when:** a fresh clone reaches the demo with the README commands and no keys.

## Phase 8: Hardening and sign-off
- [ ] Security, permissions, failure and retry review.
- [ ] Data retention settings (once the policy is known), backup and restore check.
- [ ] Deployment and user guide.

**Done when** all of these hold:
- [ ] Campaign for India and each industry
- [ ] Background progress visible
- [ ] Mock providers (real-API shapes) plus CSV
- [ ] Source and date on every record
- [ ] Enrichment and relevant contacts
- [ ] Verification results stored honestly
- [ ] Exact duplicates resolved, ambiguous ones reviewed
- [ ] Qualification and plant ranking with reasons and evidence
- [ ] Fit, intent, relevance and confidence separate
- [ ] No duplicate companies or records after retries
- [ ] All result states visible, including failed
- [ ] No outreach anywhere
- [ ] Brief and decision log updated

## Next
Research Problem 2 (voice) alongside Phases 5-8. Its phase file is written after its scope is agreed.

## Optional live track (only if keys and permission are later provided)
Re-check provider docs and terms; write live adapters (Apollo, Exa, Hunter, LLM); run one small campaign; then a pilot on 30-50 hand-verified companies per industry before trusting any provider or weight.
