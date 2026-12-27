import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { callCompleteRequestSchema } from "@/lib/schemas/calls";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  CallsError,
  completeCallRecord,
} from "@/server/modules/calls/service";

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

  const parsed = callCompleteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid call completion payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await completeCallRecord(db, audit, {
      callId,
      transcript: parsed.data.transcript,
      summary: parsed.data.summary,
      endedReason: parsed.data.endedReason,
      status: parsed.data.status,
      actorId: auth.session.user.id,
    });
    return jsonData(result);
  } catch (error) {
    if (error instanceof CallsError && error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    console.error(
      "Complete call error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Failed to save completed call", 500);
  }
}
