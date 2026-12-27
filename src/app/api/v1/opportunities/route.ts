import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createOpportunitySchema } from "@/lib/schemas/core";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  CoreError,
  createOpportunity,
  listOpportunities,
} from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const stageKey = searchParams.get("stageKey") ?? undefined;
  const accountId = searchParams.get("accountId") ?? undefined;

  try {
    const opportunities = await listOpportunities(getDb(), {
      stageKey,
      accountId,
    });
    return jsonData({ opportunities });
  } catch (error) {
    console.error("List opportunities error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load opportunities", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = createOpportunitySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid opportunity payload",
      400,
    );
  }

  const amountPaise =
    parsed.data.amountPaise ??
    Math.round((parsed.data.amountRupees ?? 0) * 100);

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const created = await createOpportunity(db, audit, {
      accountId: parsed.data.accountId,
      leadId: parsed.data.leadId,
      title: parsed.data.title,
      amountPaise,
      region: parsed.data.region,
      expectedCloseDate: parsed.data.expectedCloseDate,
      nextAction: parsed.data.nextAction,
      nextActionDueAt: parsed.data.nextActionDueAt,
      actorId: auth.session.user.id,
    });
    return jsonData(created, 201);
  } catch (error) {
    if (error instanceof CoreError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "INVALID_TRANSITION" || error.code === "CONFLICT"
            ? 409
            : 400;
      return jsonError(error.code === "INVALID_TRANSITION" ? "INVALID_STATE" : error.code, error.message, status);
    }
    console.error("Create opportunity error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to create opportunity", 500);
  }
}
