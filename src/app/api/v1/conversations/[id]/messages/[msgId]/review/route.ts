import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { reviewMessageSchema } from "@/lib/schemas/conversations";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  ConversationError,
  reviewPendingMessage,
} from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; msgId: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id, msgId } = await context.params;
  const convId = parseCampaignId(id);
  const messageId = parseCampaignId(msgId);
  if (!convId || !messageId) {
    return jsonError("VALIDATION_FAILED", "Invalid id", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = reviewMessageSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_FAILED", "Invalid decision", 400);
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await reviewPendingMessage(db, audit, {
      conversationId: convId,
      messageId,
      decision: parsed.data.decision,
      bypassBusinessHours: parsed.data.bypassBusinessHours,
      actorId: auth.session.user.id,
    });
    return jsonData(result);
  } catch (error) {
    if (error instanceof ConversationError) {
      const status = error.code === "NOT_FOUND" ? 404 : 409;
      return jsonError("INVALID_STATE", error.message, status);
    }
    console.error("Review message error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to review draft", 500);
  }
}
