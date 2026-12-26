# Data Contract (fixtures, fields, expected results)

## Claim fields in `llm/extractions`
| field | value |
|---|---|
| facility_location | "City, State" (a foreign place for foreign-only companies) |
| manufacturing_activity | process description |
| sub_industry | slug below |
| asset_class | one claim per asset class |
| continuous_operation | true |
| scale_employees | number |
| monitoring_system | text |
| maintenance_signal | text |

`sourceType` is `official_website` when the page's domain is the company's domain, otherwise `other`.

## Slugs
- steel: integrated_steel, rolling_mill, foundry_casting, fabrication
- automobile: auto_components, cnc_machining, forging_casting, stamping_fabrication
- textile: spinning, weaving, processing_dyeing, garment_unit
- any: trader (excluded)

## Mock lookup keys
| Data | Key |
|---|---|
| organization_search | industry and page (25 per page) |
| organization_enrich, people_search | domain |
| exa/search, llm/extractions | domain, or the Apollo organization ID when there is no domain |
| people_match | Apollo person ID |
| hunter/email_verifier | email, with `@` written as `_at_` |

## Mapping notes
- Organization search has no location or sub-industry. Apply state, city and sub-industry filters **after** research.
- Real providers use their own industry names; the mock uses `steel`, `automobile`, `textile`. Keep a mapping table in the adapter.
- A contact's `emailStatus` comes from the verification result, not from Apollo's `email_status`.
- Enrichment city and state are the headquarters. Plant location comes from evidence.

## Expected result for `csv/leads_import.csv`
Import after discovery has run for all three industries. Rows are numbered without the header.

| Rows | Expected |
|---|---|
| 1-12 | Linked to existing companies |
| 13 | Linked (exact repeat) |
| 14 | Linked (same domain, legal-suffix and case variant) |
| 15 | Possible duplicate (similar name, no website) |
| 16 | Possible duplicate (same domain, different name) |
| 17 | Rejected: company name missing |
| 18 | Rejected: invalid email |
| 19 | Linked; the formula text is stored as plain text and escaped on any export |
