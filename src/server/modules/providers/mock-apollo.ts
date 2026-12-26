import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  CompanyDiscoveryProvider,
  CompanyFilters,
  CompanyRef,
  Outcome,
  Page,
  RawCompany,
} from "./types";

// Maps internal industry slugs to fixture/provider keys (per DATA_CONTRACT.md).
const INDUSTRY_FIXTURE_MAP: Record<CompanyFilters["industry"], string> = {
  steel: "steel",
  automobile: "automobile",
  textile: "textile",
};

const apolloSearchOrgSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  website_url: z.string().nullable().optional(),
  primary_domain: z.string().nullable().optional(),
  linkedin_url: z.string().nullable().optional(),
  founded_year: z.number().int().nullable().optional(),
});

const apolloSearchResponseSchema = z.object({
  pagination: z.object({
    page: z.number().int().min(1),
    per_page: z.number().int().min(1),
    total_entries: z.number().int().min(0),
    total_pages: z.number().int().min(0),
  }),
  organizations: z.array(apolloSearchOrgSchema),
});

const apolloEnrichResponseSchema = z.object({
  organization: z
    .object({
      id: z.string().min(1),
      name: z.string().min(1),
      primary_domain: z.string().nullable().optional(),
      website_url: z.string().nullable().optional(),
      industry: z.string().nullable().optional(),
      keywords: z.array(z.string()).optional(),
      estimated_num_employees: z.number().int().nullable().optional(),
      city: z.string().nullable().optional(),
      state: z.string().nullable().optional(),
      country: z.string().nullable().optional(),
      raw_address: z.string().nullable().optional(),
      short_description: z.string().nullable().optional(),
    })
    .nullable(),
});

function isSafeFixtureKey(value: string): boolean {
  return /^[a-z0-9._-]+$/i.test(value) && !value.includes("..");
}

function getFixturesRoot(): string {
  return path.join(process.cwd(), "fixtures", "apollo");
}

async function readJsonFixture(filePath: string): Promise<unknown | null> {
  try {
    const content = await fs.readFile(filePath, "utf8");
    return JSON.parse(content) as unknown;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}

export class MockApolloProvider implements CompanyDiscoveryProvider {
  readonly name = "mock_apollo";
  private readonly fixturesRoot: string;

  constructor(fixturesRoot = getFixturesRoot()) {
    this.fixturesRoot = fixturesRoot;
  }

  async searchCompanies(
    filters: CompanyFilters,
    cursor?: string,
  ): Promise<Outcome<Page<RawCompany>>> {
    const industryKey = INDUSTRY_FIXTURE_MAP[filters.industry];
    const page = cursor ? Number.parseInt(cursor, 10) : 1;
    if (!Number.isInteger(page) || page < 1) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Invalid page cursor: ${cursor}`,
      };
    }

    const filePath = path.join(
      this.fixturesRoot,
      "organization_search",
      `${industryKey}_page${page}.json`,
    );

    let rawJson: unknown | null;
    try {
      rawJson = await readJsonFixture(filePath);
    } catch {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Malformed fixture JSON for ${industryKey} page ${page}`,
      };
    }

    // Per MOCK_DATA.md: a missing fixture file means an empty result.
    if (rawJson === null) {
      return {
        ok: true,
        data: { items: [], page, totalPages: 0, nextCursor: null },
        usage: { units: 1, requestId: `mock-search-${industryKey}-p${page}` },
      };
    }

    const parsed = apolloSearchResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Apollo search schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    const items: RawCompany[] = parsed.data.organizations.map((org) => ({
      provider: this.name,
      externalId: org.id,
      name: org.name,
      domain: org.primary_domain ?? null,
      websiteUrl: org.website_url ?? null,
      industry: filters.industry,
      keywords: [],
      estimatedEmployees: null,
      hqCity: null,
      hqState: null,
      hqCountry: null,
      rawAddress: null,
      shortDescription: null,
      foundedYear: org.founded_year ?? null,
      rawPayload: org as unknown as Record<string, unknown>,
      sourceUrl: org.website_url ?? null,
    }));

    const nextCursor =
      parsed.data.pagination.page < parsed.data.pagination.total_pages
        ? String(parsed.data.pagination.page + 1)
        : null;

    return {
      ok: true,
      data: {
        items,
        page: parsed.data.pagination.page,
        totalPages: parsed.data.pagination.total_pages,
        nextCursor,
      },
      usage: { units: 1, requestId: `mock-search-${industryKey}-p${page}` },
    };
  }

  async enrichCompany(ref: CompanyRef): Promise<Outcome<RawCompany | null>> {
    const domain = ref.domain?.trim().toLowerCase();
    if (!domain || !isSafeFixtureKey(domain)) {
      return {
        ok: true,
        data: null,
        usage: { units: 0, requestId: "mock-enrich-skipped-no-domain" },
      };
    }

    const filePath = path.join(
      this.fixturesRoot,
      "organization_enrich",
      `${domain}.json`,
    );

    let rawJson: unknown | null;
    try {
      rawJson = await readJsonFixture(filePath);
    } catch {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Malformed enrich fixture JSON for ${domain}`,
      };
    }

    if (rawJson === null) {
      return {
        ok: true,
        data: null,
        usage: { units: 1, requestId: `mock-enrich-${domain}-empty` },
      };
    }

    const parsed = apolloEnrichResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Apollo enrich schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    const org = parsed.data.organization;
    if (!org) {
      return {
        ok: true,
        data: null,
        usage: { units: 1, requestId: `mock-enrich-${domain}-null` },
      };
    }

    return {
      ok: true,
      data: {
        provider: this.name,
        externalId: org.id,
        name: org.name,
        domain: org.primary_domain ?? domain,
        websiteUrl: org.website_url ?? null,
        industry: org.industry ?? null,
        keywords: org.keywords ?? [],
        estimatedEmployees: org.estimated_num_employees ?? null,
        hqCity: org.city ?? null,
        hqState: org.state ?? null,
        hqCountry: org.country ?? null,
        rawAddress: org.raw_address ?? null,
        shortDescription: org.short_description ?? null,
        foundedYear: null,
        rawPayload: org as unknown as Record<string, unknown>,
        sourceUrl: org.website_url ?? null,
      },
      usage: { units: 1, requestId: `mock-enrich-${domain}` },
    };
  }
}
