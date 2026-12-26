import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  Outcome,
  WebPage,
  WebResearchContext,
  WebResearchProvider,
} from "./types";

const exaResultSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  url: z.string().min(1),
  publishedDate: z.string().nullable().optional(),
  author: z.string().nullable().optional(),
  text: z.string().default(""),
  highlights: z.array(z.string()).optional(),
});

const exaSearchResponseSchema = z.object({
  requestId: z.string().optional(),
  results: z.array(exaResultSchema),
});

function isSafeFixtureKey(value: string): boolean {
  return /^[a-z0-9._-]+$/i.test(value) && !value.includes("..");
}

export function resolveResearchFixtureKey(
  ctx?: WebResearchContext,
): string | null {
  const domain = ctx?.domain?.trim().toLowerCase();
  if (domain && isSafeFixtureKey(domain)) return domain;
  const providerId = ctx?.providerId?.trim();
  if (providerId && isSafeFixtureKey(providerId)) return providerId;
  return null;
}

function getFixturesRoot(): string {
  return path.join(process.cwd(), "fixtures", "exa", "search");
}

export class MockExaProvider implements WebResearchProvider {
  readonly name = "mock_exa";
  private readonly fixturesRoot: string;

  constructor(fixturesRoot = getFixturesRoot()) {
    this.fixturesRoot = fixturesRoot;
  }

  async search(
    _query: string,
    limit: number,
    ctx?: WebResearchContext,
  ): Promise<Outcome<WebPage[]>> {
    const key = resolveResearchFixtureKey(ctx);
    if (!key) {
      return {
        ok: true,
        data: [],
        usage: { units: 0, requestId: "mock-exa-no-key" },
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
          data: [],
          usage: { units: 1, requestId: `mock-exa-${key}-empty` },
        };
      }
      return {
        ok: false,
        kind: "invalid_response",
        message: `Malformed Exa fixture JSON for ${key}`,
      };
    }

    const parsed = exaSearchResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Exa search schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    const pages: WebPage[] = parsed.data.results
      .slice(0, Math.max(limit, 1))
      .map((item) => ({
        id: item.id,
        url: item.url,
        title: item.title,
        publishedDate: item.publishedDate ?? null,
        text: item.text,
        highlights: item.highlights ?? [],
      }));

    return {
      ok: true,
      data: pages,
      usage: {
        units: 1,
        requestId: parsed.data.requestId ?? `mock-exa-${key}`,
      },
    };
  }
}
