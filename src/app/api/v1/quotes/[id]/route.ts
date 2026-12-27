import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getQuoteDetail } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const quoteId = parseCampaignId(id);
  if (!quoteId) return jsonError("VALIDATION_FAILED", "Invalid quote id", 400);
  const detail = await getQuoteDetail(getDb(), quoteId);
  if (!detail) return jsonError("NOT_FOUND", "Quote not found", 404);
  return jsonData(detail);
}
