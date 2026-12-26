import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  EmailVerificationProvider,
  EmailVerificationResult,
  EmailVerificationStatus,
  Outcome,
} from "./types";

const hunterVerifierSchema = z.object({
  data: z.object({
    status: z.string(),
    score: z.number().nullable().optional(),
    email: z.string().optional(),
    accept_all: z.boolean().optional(),
    disposable: z.boolean().optional(),
    webmail: z.boolean().optional(),
  }),
});

export function emailToHunterFixtureKey(email: string): string {
  return email.trim().toLowerCase().replaceAll("@", "_at_");
}

function isSafeFixtureKey(value: string): boolean {
  return /^[a-z0-9._-]+$/i.test(value) && !value.includes("..");
}

function mapHunterStatus(data: z.infer<typeof hunterVerifierSchema>["data"]): EmailVerificationStatus {
  const s = data.status.trim().toLowerCase();
  if (s === "invalid") return "invalid";
  if (s === "disposable" || data.disposable) return "disposable";
  if (s === "accept_all" || data.accept_all) return "accept_all";
  if (s === "webmail" || data.webmail) return "webmail";
  if (s === "valid") return "valid";
  return "unknown";
}

export class MockHunterProvider implements EmailVerificationProvider {
  readonly name = "mock_hunter";
  private readonly fixturesRoot: string;

  constructor(
    fixturesRoot = path.join(process.cwd(), "fixtures", "hunter", "email_verifier"),
  ) {
    this.fixturesRoot = fixturesRoot;
  }

  async verifyEmail(email: string): Promise<Outcome<EmailVerificationResult>> {
    const normalized = email.trim().toLowerCase();
    const key = emailToHunterFixtureKey(normalized);
    if (!key || !isSafeFixtureKey(key)) {
      return {
        ok: true,
        data: {
          email: normalized,
          status: "unknown",
          rawStatus: "invalid_key",
          score: null,
          provider: this.name,
        },
        usage: { units: 0, requestId: "mock-hunter-skipped" },
      };
    }

    const filePath = path.join(this.fixturesRoot, `${key}.json`);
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
          data: {
            email: normalized,
            status: "unknown",
            rawStatus: "not_found",
            score: null,
            provider: this.name,
          },
          usage: { units: 1, requestId: "mock-hunter-empty" },
        };
      }
      return {
        ok: false,
        kind: "invalid_response",
        message: "Malformed Hunter verifier fixture",
      };
    }

    const parsed = hunterVerifierSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        kind: "invalid_response",
        message: `Hunter verifier schema mismatch: ${parsed.error.issues[0]?.message ?? "invalid payload"}`,
      };
    }

    return {
      ok: true,
      data: {
        email: normalized,
        status: mapHunterStatus(parsed.data.data),
        rawStatus: parsed.data.data.status,
        score: parsed.data.data.score ?? null,
        provider: this.name,
      },
      usage: { units: 1, requestId: "mock-hunter-ok" },
    };
  }
}
