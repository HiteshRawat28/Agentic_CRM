# Mock Data

All data is fictional. Domains end in `.example`; phone numbers (+91 00000...) are deliberately unreachable.
Regenerate: `python3 generate_mock_data.py --out fixtures`. Use at least 12 per industry to keep every edge case.

| Folder | Mimics | Notes |
|---|---|---|
| apollo/organization_search | POST /api/v1/mixed_companies/search | Sparse: no industry, city or headcount |
| apollo/organization_enrich | GET /api/v1/organizations/enrich | By domain |
| apollo/people_search | POST /api/v1/mixed_people/api_search | Obfuscated last name, no email or phone |
| apollo/people_match | POST /api/v1/people/match | Full person |
| exa/search | POST https://api.exa.ai/search | By domain (company ID if none) |
| llm/extractions | Our own LLM extraction output | Lets the app run without an LLM key |
| hunter/email_verifier | GET /v2/email-verifier | `@` in filenames is `_at_` |
| errors | Failure responses | Files named `assumed` are not checked against docs |
| csv/leads_import.csv | User upload | Duplicates, near matches, bad rows, formula text |
| ground_truth.json | Expected results | For automated tests only; the app must never read it |

## Fidelity
Shapes were modelled on public documentation and third-party examples on 26 December 2026. They are a **subset** of real fields, and pages and filenames are our own convention. Apollo organization search was read from the official reference; the others are less firmly confirmed. Re-check all of them before writing live adapters.

## How the mock provider must work
It implements the same adapter interface as the live one and returns these raw bodies, so the same Zod schemas and mappers run in both modes. A missing file means an empty result. Failure simulation is switched on by configuration.

## Edge-case scenarios (`scenario` in ground truth)
ideal, trader, no_evidence, conflict, weak_source, foreign_only, review_subindustry, no_domain, plant_outside_hq, injection, no_contacts, foreign_hq_india_plant.

`ground_truth.json` comes from the same rules the app implements. Matching it shows the code is correct, **not** that the rules pick good real-world prospects.
