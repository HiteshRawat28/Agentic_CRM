import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { discountReviewSchema } from "@/lib/schemas/quotes";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { QuoteError, reviewQuoteDiscount } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const quoteId = parseCampaignId(id);
  if (!quoteId) return jsonError("VALIDATION_FAILED", "Invalid quote id", 400);
  const body = await request.json().catch(() => null);
  const parsed = discountReviewSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_FAILED", "Invalid discount decision", 400);
  }
  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const res = await reviewQuoteDiscount(db, audit, {
      quoteId,
      decision: parsed.data.decision,
      actorId: auth.session.user.id,
    });
    return jsonData(res);
  } catch (error) {
    if (error instanceof QuoteError) {
      return jsonError(
        error.code === "NOT_FOUND" ? "NOT_FOUND" : "INVALID_STATE",
        error.message,
        error.code === "NOT_FOUND" ? 404 : 409,
      );
    }
    return jsonError("INTERNAL", "Failed to review discount", 500);
  }
}
