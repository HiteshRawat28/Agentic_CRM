import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  ContactDiscoveryProvider,
  ContactSearchHit,
  Outcome,
  RawContact,
} from "./types";

const peopleSearchSchema = z.object({
  people: z.array(
    z.object({
      id: z.string().min(1),
      first_name: z.string().default(""),
      last_name_obfuscated: z.string().nullable().optional(),
      title: z.string().nullable().optional(),
    }),
  ),
});

const peopleMatchSchema = z.object({
  person: z
    .object({
      id: z.string().min(1),
      name: z.string().optional(),
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      title: z.string().nullable().optional(),
      seniority: z.string().nullable().optional(),
      departments: z.array(z.string()).optional(),
      email: z.string().nullable().optional(),
      // NOTE: email_status from Apollo is intentionally NOT mapped to Contact.emailStatus.
      // Per DATA_CONTRACT.md, emailStatus comes from verification results only.
      linkedin_url: z.string().nullable().optional(),
      employment_history: z
        .array(
          z.object({
            title: z.string().nullable().optional(),
            current: z.boolean().optional(),
            start_date: z.string().nullable().optional(),
            end_date: z.string().nullable().optional(),
          }),
        )
        .optional(),
    })
    .nullable(),
});

function isSafeFixtureKey(value: string): boolean {
  return /^[a-z0-9._-]+$/i.test(value) && !value.includes("..");
}

export class MockApolloContactsProvider implements ContactDiscoveryProvider {
  readonly name = "mock_apollo_contacts";
  private readonly fixturesRoot: string;

  constructor(
    fixturesRoot = path.join(process.cwd(), "fixtures", "apollo"),
  ) {
    this.fixturesRoot = fixturesRoot;
  }

  async searchContacts(
    domain: string,
    limit: number,
  ): Promise<Outcome<ContactSearchHit[]>> {
    const key = domain.trim().toLowerCase();
    if (!key || !isSafeFixtureKey(key)) {
      return {
        ok: true,
        data: [],
        usage: { units: 0, requestId: "mock-people-search-no-key" },
      };
    }

    const filePath = path.join(this.fixturesRoot, "people_search", `${key}.json`);
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(await fs.readFile(filePath, "utf8")) as unknown;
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
          usage: { units: 1, requestId: `mock-people-search-${key}-empty` },
        };
      }
      return {
        ok: false,
        kind: "invalid_response",
        message: `Malformed people_search fixture for ${key}`,
      };
    }

    const parsed = peopleSearchSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Apollo people_search schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    return {
      ok: true,
      data: parsed.data.people.slice(0, Math.max(limit, 1)).map((p) => ({
        externalId: p.id,
        firstName: p.first_name,
        lastNameObfuscated: p.last_name_obfuscated ?? null,
        title: p.title ?? null,
      })),
      usage: { units: 1, requestId: `mock-people-search-${key}` },
    };
  }

  async enrichContact(personId: string): Promise<Outcome<RawContact | null>> {
    const key = personId.trim();
    if (!key || !isSafeFixtureKey(key)) {
      return {
        ok: true,
        data: null,
        usage: { units: 0, requestId: "mock-people-match-no-key" },
      };
    }

    const filePath = path.join(this.fixturesRoot, "people_match", `${key}.json`);
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(await fs.readFile(filePath, "utf8")) as unknown;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return {
          ok: true,
          data: null,
          usage: { units: 1, requestId: `mock-people-match-${key}-empty` },
        };
      }
      return {
        ok: false,
        kind: "invalid_response",
        message: `Malformed people_match fixture for ${key}`,
      };
    }

    const parsed = peopleMatchSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Apollo people_match schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    const person = parsed.data.person;
    if (!person) {
      return {
        ok: true,
        data: null,
        usage: { units: 1, requestId: `mock-people-match-${key}-null` },
      };
    }

    const history = person.employment_history ?? [];
    const currentJob = history.find((h) => h.current === true) ?? history[0];
    const employmentStatus: RawContact["employmentStatus"] =
      currentJob?.current === true
        ? "current"
        : currentJob?.current === false
          ? "former"
          : "unknown";

    const fullName =
      person.name?.trim() ||
      [person.first_name, person.last_name].filter(Boolean).join(" ").trim() ||
      "Unknown";

    return {
      ok: true,
      data: {
        provider: this.name,
        externalId: person.id,
        fullName,
        title: person.title ?? currentJob?.title ?? null,
        department: person.departments?.[0] ?? null,
        seniority: person.seniority ?? null,
        email: person.email?.trim().toLowerCase() ?? null,
        linkedinUrl: person.linkedin_url ?? null,
        employmentStatus,
        startDate: currentJob?.start_date ?? null,
        endDate: currentJob?.end_date ?? null,
        rawPayload: person as unknown as Record<string, unknown>,
      },
      usage: { units: 1, requestId: `mock-people-match-${key}` },
    };
  }
}
