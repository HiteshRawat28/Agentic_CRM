import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { getContactsService } from "@/lib/contacts-api";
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
  const leadId = parseCampaignId(id);
  if (!leadId) {
    return jsonError("VALIDATION_FAILED", "Invalid lead id", 400);
  }

  try {
    const [detail, contacts] = await Promise.all([
      getResearchService().getLeadDetail(leadId),
      getContactsService().listContactsForLead(leadId),
    ]);
    return jsonData({ ...detail, contacts });
  } catch (error) {
    return handleLeadRouteError(error);
  }
}
