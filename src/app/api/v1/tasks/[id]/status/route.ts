import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { updateTaskStatusSchema } from "@/lib/schemas/core";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { CoreError, updateTaskStatus } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const taskId = parseCampaignId(id);
  if (!taskId) return jsonError("VALIDATION_FAILED", "Invalid task id", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = updateTaskStatusSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid status payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const updated = await updateTaskStatus(db, audit, {
      taskId,
      status: parsed.data.status,
      actorId: auth.session.user.id,
    });
    return jsonData(updated);
  } catch (error) {
    if (error instanceof CoreError && error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    console.error("Update task status error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to update task status", 500);
  }
}
