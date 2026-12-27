import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { recordPaymentSchema } from "@/lib/schemas/quotes";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { QuoteError, recordMockPayment } from "@/server/modules/quotes/service";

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

  const body = await request.json().catch(() => null);
  const parsed = recordPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid payment",
      400,
    );
  }
  const amountPaise =
    parsed.data.amountPaise ?? Math.round((parsed.data.amountRupees ?? 0) * 100);
  if (amountPaise <= 0) {
    return jsonError("VALIDATION_FAILED", "Amount must be greater than zero", 400);
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const res = await recordMockPayment(db, audit, {
      salesOrderId: orderId,
      amountPaise,
      method: parsed.data.method,
      reference: parsed.data.reference,
      idempotencyKey: parsed.data.idempotencyKey,
      actorId: auth.session.user.id,
    });
    return jsonData(res, res.duplicate ? 200 : 201);
  } catch (error) {
    if (error instanceof QuoteError) {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    return jsonError("INTERNAL", "Failed to record mock payment", 500);
  }
}
