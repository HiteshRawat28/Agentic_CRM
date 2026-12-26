import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getResearchService, handleLeadRouteError } from "@/lib/research-api";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const facilityId = parseCampaignId(id);
  if (!facilityId) {
    return jsonError("VALIDATION_FAILED", "Invalid facility id", 400);
  }

  try {
    const data = await getResearchService().getFacilityAssessment(facilityId);
    return jsonData(data);
  } catch (error) {
    return handleLeadRouteError(error);
  }
}
