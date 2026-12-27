import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { reviseQuoteSchema } from "@/lib/schemas/quotes";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  createRevisedQuoteVersion,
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
  const quoteId = parseCampaignId(id);
  if (!quoteId) return jsonError("VALIDATION_FAILED", "Invalid quote id", 400);
  const body = await request.json().catch(() => null);
  const parsed = reviseQuoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid revision",
      400,
    );
  }
  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const version = await createRevisedQuoteVersion(db, audit, {
      quoteId,
      ...parsed.data,
      actorId: auth.session.user.id,
    });
    return jsonData(version, 201);
  } catch (error) {
    if (error instanceof QuoteError && error.code === "NOT_FOUND") {
      return jsonError("NOT_FOUND", error.message, 404);
    }
    return jsonError(
      "VALIDATION_FAILED",
      error instanceof Error ? error.message : "Failed to revise quote",
      400,
    );
  }
}
