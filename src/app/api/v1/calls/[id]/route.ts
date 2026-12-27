import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getCallDetail } from "@/server/modules/calls/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const callId = parseCampaignId(id);
  if (!callId) {
    return jsonError("VALIDATION_FAILED", "Invalid call id", 400);
  }

  try {
    const detail = await getCallDetail(getDb(), callId);
    if (!detail) {
      return jsonError("NOT_FOUND", "Call not found", 404);
    }
    return jsonData(detail);
  } catch (error) {
    console.error(
      "Get call detail error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Failed to load call detail", 500);
  }
}
