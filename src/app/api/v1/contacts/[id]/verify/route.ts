import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import {
  getContactsService,
  handleContactRouteError,
} from "@/lib/contacts-api";
import { jsonData, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const contactId = parseCampaignId(id);
  if (!contactId) {
    return jsonError("VALIDATION_FAILED", "Invalid contact id", 400);
  }

  try {
    const result = await getContactsService().verifySingleContact(
      contactId,
      auth.session.user.id,
    );
    return jsonData(result);
  } catch (error) {
    return handleContactRouteError(error);
  }
}
