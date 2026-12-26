import { requireSession } from "@/lib/campaigns-api";
import { jsonData } from "@/lib/http";
import { getResearchService, handleLeadRouteError } from "@/lib/research-api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  try {
    const items = await getResearchService().listLeads({
      status: searchParams.get("status") || undefined,
      priority: searchParams.get("priority") || undefined,
      industry: searchParams.get("industry") || undefined,
      state: searchParams.get("state") || undefined,
      q: searchParams.get("q") || undefined,
    });
    return jsonData(items);
  } catch (error) {
    return handleLeadRouteError(error);
  }
}
