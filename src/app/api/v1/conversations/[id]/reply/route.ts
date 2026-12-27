import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { conversationReplySchema } from "@/lib/schemas/conversations";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  ConversationError,
  postConversationReplyOrNote,
} from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const convId = parseCampaignId(id);
  if (!convId) return jsonError("VALIDATION_FAILED", "Invalid conversation id", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = conversationReplySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid reply payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await postConversationReplyOrNote(db, audit, {
      conversationId: convId,
      body: parsed.data.body,
      kind: parsed.data.kind,
      messageKind: parsed.data.messageKind,
      idempotencyKey: parsed.data.idempotencyKey,
      bypassBusinessHours: parsed.data.bypassBusinessHours,
      actorId: auth.session.user.id,
      actorName: auth.session.user.name,
    });
    return jsonData(result, result.duplicate ? 200 : 201);
  } catch (error) {
    if (error instanceof ConversationError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "OPTED_OUT" ||
              error.code === "WHATSAPP_WINDOW_EXPIRED" ||
              error.code === "INVALID_STATE"
            ? 409
            : 400;
      return jsonError(
        error.code === "OPTED_OUT" || error.code === "WHATSAPP_WINDOW_EXPIRED"
          ? "INVALID_STATE"
          : error.code === "AI_ERROR"
            ? "PROVIDER_UNAVAILABLE"
            : error.code === "TOKEN_EXPIRED"
              ? "FORBIDDEN"
              : error.code,
        error.message,
        status,
      );
    }
    console.error("Reply error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to save reply", 500);
  }
}
