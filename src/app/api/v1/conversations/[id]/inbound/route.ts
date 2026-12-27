import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { inboundMessageSchema } from "@/lib/schemas/conversations";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  ConversationError,
  ingestInboundMessage,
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

  const parsed = inboundMessageSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid inbound payload",
      400,
    );
  }

  const receivedAt = parsed.data.receivedAt
    ? new Date(parsed.data.receivedAt)
    : undefined;
  if (receivedAt && Number.isNaN(receivedAt.getTime())) {
    return jsonError("VALIDATION_FAILED", "Invalid receivedAt timestamp", 400);
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await ingestInboundMessage(db, audit, {
      conversationId: convId,
      body: parsed.data.body,
      senderName: parsed.data.senderName,
      idempotencyKey: parsed.data.idempotencyKey,
      receivedAt,
      actorId: auth.session.user.id,
    });
    return jsonData(result, result.duplicate ? 200 : 201);
  } catch (error) {
    if (error instanceof ConversationError && error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    console.error("Inbound message error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to ingest inbound message", 500);
  }
}
