import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  handoffOrderToDelivery,
  QuoteError,
} from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const orderId = parseCampaignId(id);
  if (!orderId) return jsonError("VALIDATION_FAILED", "Invalid order id", 400);

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const res = await handoffOrderToDelivery(db, audit, {
      salesOrderId: orderId,
      actorId: auth.session.user.id,
    });
    return jsonData(res);
  } catch (error) {
    if (error instanceof QuoteError) {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    return jsonError("INTERNAL", "Failed to hand off order", 500);
  }
}
