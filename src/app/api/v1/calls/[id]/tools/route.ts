import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { callToolRequestSchema } from "@/lib/schemas/calls";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { CallsError, executeCallTool } from "@/server/modules/calls/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const callId = parseCampaignId(id);
  if (!callId) {
    return jsonError("VALIDATION_FAILED", "Invalid call id", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = callToolRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid tool payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await executeCallTool(db, audit, {
      callId,
      payload: parsed.data,
      actorId: auth.session.user.id,
    });
    return jsonData(result);
  } catch (error) {
    if (error instanceof CallsError && error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    console.error(
      "Execute call tool error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Failed to persist call tool event", 500);
  }
}
