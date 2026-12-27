import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { callTokenRequestSchema } from "@/lib/schemas/calls";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  createBrowserCallRecord,
  findActiveOptOut,
} from "@/server/modules/calls/service";
import { getVoiceAgentSettings } from "@/server/modules/calls/settings";
import { mintGeminiLiveToken } from "@/server/modules/calls/token";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonError(
      "PROVIDER_UNAVAILABLE",
      "GEMINI_API_KEY is not configured on the server.",
      503,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = callTokenRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid call token request",
      400,
      {
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join(".") || "body",
          issue: issue.message,
        })),
      },
    );
  }

  try {
    const db = getDb();
    const [account] = await db
      .select({
        id: accounts.id,
        displayName: accounts.displayName,
        industry: accounts.industry,
      })
      .from(accounts)
      .where(eq(accounts.id, parsed.data.accountId))
      .limit(1);

    if (!account) {
      return jsonError("NOT_FOUND", "Selected account not found", 404);
    }

    // Enforce opt-out blocking BEFORE minting an ephemeral token.
    const optOut = await findActiveOptOut(db, {
      accountId: account.id,
      contactName: parsed.data.contactName,
    });
    if (optOut) {
      return jsonError(
        "CONFLICT",
        `This contact has opted out and cannot be called again (${optOut.reason}).`,
        409,
      );
    }

    const settings = await getVoiceAgentSettings(db);

    const minted = await mintGeminiLiveToken({
      apiKey,
      basePrompt: settings.systemPrompt,
      accountName: account.displayName,
      industry: account.industry,
      contactName: parsed.data.contactName,
    });

    const audit = createAuditService(createAuditRepository(db));
    const call = await createBrowserCallRecord(db, audit, {
      accountId: account.id,
      contactName: parsed.data.contactName,
      createdBy: auth.session.user.id,
    });

    return jsonData({
      ...minted,
      callId: call.id,
      startedAt: call.startedAt,
      account: {
        id: account.id,
        displayName: account.displayName,
        industry: account.industry,
      },
      contactName: parsed.data.contactName,
    });
  } catch (error) {
    console.error(
      "Gemini token mint error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError(
      "PROVIDER_UNAVAILABLE",
      "Failed to mint Gemini Live ephemeral token.",
      503,
    );
  }
}
