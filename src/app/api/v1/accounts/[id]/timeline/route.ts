import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getAccountTimeline } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const accountId = parseCampaignId(id);
  if (!accountId) return jsonError("VALIDATION_FAILED", "Invalid account id", 400);

  try {
    const data = await getAccountTimeline(getDb(), accountId);
    if (!data.account) return jsonError("NOT_FOUND", "Account not found", 404);
    return jsonData(data);
  } catch (error) {
    console.error("Account timeline error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load account timeline", 500);
  }
}
