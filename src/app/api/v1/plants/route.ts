import { requireSession } from "@/lib/campaigns-api";
import { jsonData } from "@/lib/http";
import { getResearchService, handleLeadRouteError } from "@/lib/research-api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const minCoverageRaw = searchParams.get("minCoverage");
  const minCoverage =
    minCoverageRaw !== null && minCoverageRaw !== ""
      ? Number(minCoverageRaw)
      : undefined;

  try {
    const plants = await getResearchService().listRankedPlants({
      industry: searchParams.get("industry") || undefined,
      state: searchParams.get("state") || undefined,
      band: searchParams.get("band") || undefined,
      minCoverage: Number.isFinite(minCoverage) ? minCoverage : undefined,
    });
    return jsonData(plants);
  } catch (error) {
    return handleLeadRouteError(error);
  }
}
