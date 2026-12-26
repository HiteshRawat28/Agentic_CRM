import {
  getCampaignService,
  handleCampaignRouteError,
  parseCampaignId,
  requireSession,
} from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const campaignId = parseCampaignId(id);
  if (!campaignId) {
    return jsonError("VALIDATION_FAILED", "Invalid campaign id", 400);
  }

  try {
    const campaign = await getCampaignService().queueContactsForCampaign(
      campaignId,
      auth.session.user.id,
    );
    return jsonData(campaign, 202);
  } catch (error) {
    return handleCampaignRouteError(error);
  }
}
