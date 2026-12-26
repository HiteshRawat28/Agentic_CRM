import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { normalizeDomain } from "../dedup/normalize";
import { resolveResearchFixtureKey } from "./mock-exa";
import type {
  EvidenceSourceType,
  ExtractedClaim,
  LlmExtractionResult,
  LlmProvider,
  Outcome,
  WebPage,
  WebResearchContext,
} from "./types";

const claimFieldSchema = z.enum([
  "facility_location",
  "manufacturing_activity",
  "sub_industry",
  "asset_class",
  "continuous_operation",
  "scale_employees",
  "monitoring_system",
  "maintenance_signal",
]);

const sourceTypeSchema = z.enum([
  "official_website",
  "government",
  "association",
  "b2b_provider",
  "news",
  "first_party",
  "manual",
  "other",
]);

const llmClaimSchema = z.object({
  field: claimFieldSchema,
  value: z.union([z.string(), z.number(), z.boolean()]),
  excerpt: z.string().min(1),
  sourceUrl: z.string().min(1),
  directness: z.enum(["direct", "inferred"]).default("direct"),
  sourceType: sourceTypeSchema.optional(),
});

const llmExtractionSchema = z.object({
  claims: z.array(llmClaimSchema),
});

function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

/**
 * Rejects any extracted claim whose excerpt is not verbatim in its source page
 * after whitespace normalization (TECHNICAL_ARCHITECTURE.md §7).
 */
export function validateClaimExcerpt(
  claim: Pick<ExtractedClaim, "excerpt" | "sourceUrl">,
  pages: WebPage[],
): boolean {
  const targetPage = pages.find((p) => p.url === claim.sourceUrl);
  if (!targetPage) return false;
  const excerptNorm = normalizeWhitespace(claim.excerpt);
  if (!excerptNorm) return false;
  const textNorm = normalizeWhitespace(targetPage.text);
  return textNorm.includes(excerptNorm);
}

/**
 * Derives sourceType from the page URL domain vs company domain (DATA_CONTRACT.md).
 */
export function deriveSourceType(
  sourceUrl: string,
  companyDomain: string | null | undefined,
  fallback?: EvidenceSourceType,
): EvidenceSourceType {
  if (fallback === "government") return "government";
  const pageDomain = normalizeDomain(sourceUrl);
  const normCompany = normalizeDomain(companyDomain);
  if (pageDomain && normCompany && pageDomain === normCompany) {
    return "official_website";
  }
  return "other";
}

function getFixturesRoot(): string {
  return path.join(process.cwd(), "fixtures", "llm", "extractions");
}

export class MockLlmProvider implements LlmProvider {
  readonly name = "mock_llm";
  private readonly fixturesRoot: string;

  constructor(fixturesRoot = getFixturesRoot()) {
    this.fixturesRoot = fixturesRoot;
  }

  async extractClaims(
    pages: WebPage[],
    ctx?: WebResearchContext,
  ): Promise<Outcome<LlmExtractionResult>> {
    const key = resolveResearchFixtureKey(ctx);
    if (!key) {
      return {
        ok: true,
        data: {
          claims: [],
          model: "mock-fixture-v1",
          promptVersion: "v0",
          schemaVersion: "v0",
        },
        usage: { units: 0, requestId: "mock-llm-no-key" },
      };
    }

    const filePath = path.join(this.fixturesRoot, `${key}.json`);
    let rawJson: unknown;
    try {
      const content = await fs.readFile(filePath, "utf8");
      rawJson = JSON.parse(content) as unknown;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return {
          ok: true,
          data: {
            claims: [],
            model: "mock-fixture-v1",
            promptVersion: "v0",
            schemaVersion: "v0",
          },
          usage: { units: 1, requestId: `mock-llm-${key}-empty` },
        };
      }
      return {
        ok: false,
        kind: "invalid_response",
        message: `Malformed LLM extraction fixture for ${key}`,
      };
    }

    const parsed = llmExtractionSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `LLM extraction schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    const verifiedClaims: ExtractedClaim[] = [];
    for (const claim of parsed.data.claims) {
      if (!validateClaimExcerpt(claim, pages)) {
        continue;
      }
      verifiedClaims.push({
        field: claim.field,
        value: claim.value,
        excerpt: claim.excerpt,
        sourceUrl: claim.sourceUrl,
        directness: claim.directness,
        sourceType: deriveSourceType(
          claim.sourceUrl,
          ctx?.domain,
          claim.sourceType,
        ),
      });
    }

    return {
      ok: true,
      data: {
        claims: verifiedClaims,
        model: "mock-fixture-v1",
        promptVersion: "v0",
        schemaVersion: "v0",
      },
      usage: { units: 1, requestId: `mock-llm-${key}` },
    };
  }
}
