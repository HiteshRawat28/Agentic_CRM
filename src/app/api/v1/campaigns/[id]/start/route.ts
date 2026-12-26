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

  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey) {
    return jsonError(
      "VALIDATION_FAILED",
      "Idempotency-Key header is required",
      400,
    );
  }

  const { id } = await context.params;
  const campaignId = parseCampaignId(id);
  if (!campaignId) {
    return jsonError("VALIDATION_FAILED", "Invalid campaign id", 400);
  }

  try {
    const campaign = await getCampaignService().startCampaign(
      campaignId,
      auth.session.user.id,
      idempotencyKey,
    );
    return jsonData(campaign, 202);
  } catch (error) {
    return handleCampaignRouteError(error);
  }
}
