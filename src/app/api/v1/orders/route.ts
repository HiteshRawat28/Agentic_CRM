import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import {
  createBuyerPoSchema,
  createSalesOrderSchema,
} from "@/lib/schemas/quotes";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  createSalesOrderFromQuote,
  listOrdersAndPos,
  QuoteError,
  recordBuyerPo,
} from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  try {
    const data = await listOrdersAndPos(getDb());
    return jsonData(data);
  } catch {
    return jsonError("INTERNAL", "Failed to load orders", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    kind?: "buyer_po" | "sales_order";
  } | null;

  const db = getDb();
  const audit = createAuditService(createAuditRepository(db));

  try {
    if (body?.kind === "buyer_po") {
      const parsed = createBuyerPoSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(
          "VALIDATION_FAILED",
          parsed.error.issues[0]?.message ?? "Invalid buyer PO",
          400,
        );
      }
      const amountPaise =
        parsed.data.amountPaise ?? Math.round((parsed.data.amountRupees ?? 0) * 100);
      const po = await recordBuyerPo(db, audit, {
        quoteId: parsed.data.quoteId,
        quoteVersionId: parsed.data.quoteVersionId,
        poNumber: parsed.data.poNumber,
        amountPaise,
        notes: parsed.data.notes,
        actorId: auth.session.user.id,
      });
      return jsonData(po, 201);
    }

    const parsed = createSalesOrderSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message ?? "Invalid sales order payload",
        400,
      );
    }
    const order = await createSalesOrderFromQuote(db, audit, {
      ...parsed.data,
      actorId: auth.session.user.id,
    });
    return jsonData(order, 201);
  } catch (error) {
    if (error instanceof QuoteError) {
      const status = error.code === "NOT_FOUND" ? 404 : 409;
      return jsonError(
        error.code === "NOT_FOUND" ? "NOT_FOUND" : "INVALID_STATE",
        error.message,
        status,
      );
    }
    return jsonError("INTERNAL", "Failed to create order record", 500);
  }
}
