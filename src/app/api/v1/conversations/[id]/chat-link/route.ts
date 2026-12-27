import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  ConversationError,
  createPublicChatToken,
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

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const link = await createPublicChatToken(db, audit, {
      conversationId: convId,
      actorId: auth.session.user.id,
    });
    return jsonData(link, 201);
  } catch (error) {
    if (error instanceof ConversationError && error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    console.error("Chat link error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to create public chat link", 500);
  }
}
