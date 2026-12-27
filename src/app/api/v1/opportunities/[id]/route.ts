import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getOpportunityDetail } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const oppId = parseCampaignId(id);
  if (!oppId) return jsonError("VALIDATION_FAILED", "Invalid opportunity id", 400);

  try {
    const detail = await getOpportunityDetail(getDb(), oppId);
    if (!detail) return jsonError("NOT_FOUND", "Opportunity not found", 404);
    return jsonData(detail);
  } catch (error) {
    console.error("Get opportunity error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load opportunity", 500);
  }
}
