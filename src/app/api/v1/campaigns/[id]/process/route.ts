import {
  getCampaignService,
  handleCampaignRouteError,
  parseCampaignId,
  requireSession,
} from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { processBatchSchema } from "@/lib/schemas/campaigns";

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

  let batchSize = 5;
  const text = await request.text();
  if (text.trim()) {
    try {
      const parsed = processBatchSchema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        return jsonError("VALIDATION_FAILED", "Invalid batchSize", 400);
      }
      batchSize = parsed.data.batchSize;
    } catch {
      return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
    }
  }

  try {
    const result = await getCampaignService().processCampaignBatch(
      campaignId,
      batchSize,
    );
    return jsonData(result);
  } catch (error) {
    return handleCampaignRouteError(error);
  }
}
