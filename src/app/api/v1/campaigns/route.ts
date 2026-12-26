import {
  getCampaignService,
  handleCampaignRouteError,
  requireSession,
} from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createCampaignSchema } from "@/lib/schemas/campaigns";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const campaigns = await getCampaignService().listCampaigns();
    return jsonData(campaigns);
  } catch (error) {
    return handleCampaignRouteError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_FAILED", "Invalid campaign input", 400, {
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        issue: issue.message,
      })),
    });
  }

  try {
    const campaign = await getCampaignService().createCampaign(
      parsed.data,
      auth.session.user.id,
    );
    return jsonData(campaign, 201);
  } catch (error) {
    return handleCampaignRouteError(error);
  }
}
