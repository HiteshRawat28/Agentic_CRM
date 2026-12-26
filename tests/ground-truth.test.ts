import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MockApolloProvider } from "@/server/modules/providers/mock-apollo";
import { MockExaProvider } from "@/server/modules/providers/mock-exa";
import {
  MockLlmProvider,
  validateClaimExcerpt,
} from "@/server/modules/providers/mock-llm";
import {
  assessCompany,
  type EvidenceItem,
} from "@/server/modules/qualification/rules";

interface GroundTruthEntry {
  apolloId: string;
  name: string;
  domain: string | null;
  industry: string;
  scenario: string;
  expectedFit: string;
  expectedSuitability: {
    score: number;
    coverage: number;
    band: string;
  } | null;
}

describe("ground_truth verification (90 mock companies)", () => {
  it("matches fit status and suitability score/coverage/band for all 90 companies", async () => {
    const rawGt = await fs.readFile(
      path.join(process.cwd(), "fixtures", "ground_truth.json"),
      "utf8",
    );
    const parsedGt = JSON.parse(rawGt) as
      | GroundTruthEntry[]
      | { companies: GroundTruthEntry[] };
    const entries = Array.isArray(parsedGt) ? parsedGt : parsedGt.companies;
    expect(entries).toHaveLength(90);

    const apollo = new MockApolloProvider();
    const exa = new MockExaProvider();
    const llm = new MockLlmProvider();

    const byKey = new Map<
      string,
      { domain: string | null; externalId: string; name: string }
    >();
    for (const industry of ["steel", "automobile", "textile"] as const) {
      for (const page of ["1", "2"]) {
        const res = await apollo.searchCompanies({ industry }, page);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        for (const org of res.data.items) {
          byKey.set(org.externalId, {
            domain: org.domain,
            externalId: org.externalId,
            name: org.name,
          });
          if (org.domain) {
            byKey.set(org.domain, {
              domain: org.domain,
              externalId: org.externalId,
              name: org.name,
            });
          }
        }
      }
    }

    const mismatches: string[] = [];

    for (const entry of entries) {
      const lookupKey = entry.domain ?? entry.apolloId;
      const company = byKey.get(entry.apolloId) ?? byKey.get(lookupKey);
      expect(company, `Missing Apollo org for ${lookupKey}`).toBeDefined();

      const pagesRes = await exa.search(company!.name, 5, {
        domain: company!.domain,
        providerId: company!.externalId,
      });
      expect(pagesRes.ok).toBe(true);
      if (!pagesRes.ok) continue;

      const extractRes = await llm.extractClaims(pagesRes.data, {
        domain: company!.domain,
        providerId: company!.externalId,
      });
      expect(extractRes.ok).toBe(true);
      if (!extractRes.ok) continue;

      for (const claim of extractRes.data.claims) {
        expect(validateClaimExcerpt(claim, pagesRes.data)).toBe(true);
      }

      const evidence: EvidenceItem[] = extractRes.data.claims.map(
        (claim, i) => ({
          id: `ev-${i}`,
          field: claim.field,
          value: claim.value,
          sourceType: claim.sourceType,
          directness: claim.directness,
          reviewStatus: "unreviewed",
          sourceUrl: claim.sourceUrl,
        }),
      );

      const assessed = assessCompany({
        evidence,
        researchChecked: true,
      });

      if (assessed.companyFit.status !== entry.expectedFit) {
        mismatches.push(
          `${lookupKey} (${entry.scenario}): fit expected=${entry.expectedFit} got=${assessed.companyFit.status} reasons=${assessed.companyFit.reasonCodes.join(",")}`,
        );
      }

      if (entry.expectedSuitability === null) {
        if (assessed.suitability !== null) {
          mismatches.push(
            `${lookupKey} (${entry.scenario}): suitability expected=null got=${assessed.suitability.score}`,
          );
        }
      } else {
        const exp = entry.expectedSuitability;
        if (
          assessed.suitability?.score !== exp.score ||
          assessed.suitability?.coverage !== exp.coverage ||
          assessed.suitability?.band !== exp.band
        ) {
          mismatches.push(
            `${lookupKey} (${entry.scenario}): suitability expected=${exp.score}/${exp.coverage}/${exp.band} got=${assessed.suitability?.score}/${assessed.suitability?.coverage}/${assessed.suitability?.band}`,
          );
        }
      }
    }

    expect(mismatches).toEqual([]);
  });

  it("rejects claims whose excerpt is missing from page text", () => {
    const ok = validateClaimExcerpt(
      {
        excerpt: "Fabricated machinery claim.",
        sourceUrl: "https://www.example.com/plant",
      },
      [
        {
          id: "1",
          url: "https://www.example.com/plant",
          title: "Plant",
          publishedDate: null,
          text: "The company operates a rolling mill in Pune.",
          highlights: [],
        },
      ],
    );
    expect(ok).toBe(false);
  });
});
