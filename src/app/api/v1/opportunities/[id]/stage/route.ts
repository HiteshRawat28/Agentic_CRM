import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { moveStageSchema } from "@/lib/schemas/core";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { CoreError, moveOpportunityStage } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const oppId = parseCampaignId(id);
  if (!oppId) return jsonError("VALIDATION_FAILED", "Invalid opportunity id", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = moveStageSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid stage move payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const moved = await moveOpportunityStage(db, audit, {
      opportunityId: oppId,
      toStageKey: parsed.data.toStageKey,
      reason: parsed.data.reason,
      nextAction: parsed.data.nextAction,
      nextActionDueAt: parsed.data.nextActionDueAt,
      actorId: auth.session.user.id,
      actorType: "user",
    });
    return jsonData(moved);
  } catch (error) {
    if (error instanceof CoreError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "INVALID_TRANSITION"
            ? 409
            : 400;
      return jsonError(
        error.code === "INVALID_TRANSITION" ? "INVALID_STATE" : error.code,
        error.message,
        status,
      );
    }
    console.error("Move stage error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to move stage", 500);
  }
}
