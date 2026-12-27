import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getConversationDetail } from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const convId = parseCampaignId(id);
  if (!convId) return jsonError("VALIDATION_FAILED", "Invalid conversation id", 400);

  try {
    const detail = await getConversationDetail(getDb(), convId);
    if (!detail) return jsonError("NOT_FOUND", "Conversation not found", 404);
    return jsonData(detail);
  } catch (error) {
    console.error("Get conversation error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load conversation", 500);
  }
}
