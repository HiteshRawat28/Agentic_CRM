import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createQuoteSchema } from "@/lib/schemas/quotes";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  createQuoteWithVersion,
  listQuotes,
  QuoteError,
} from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  try {
    const quotes = await listQuotes(getDb());
    return jsonData({ quotes });
  } catch {
    return jsonError("INTERNAL", "Failed to load quotes", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createQuoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid quote payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const created = await createQuoteWithVersion(db, audit, {
      ...parsed.data,
      actorId: auth.session.user.id,
    });
    return jsonData(created, 201);
  } catch (error) {
    if (error instanceof QuoteError) {
      return jsonError("VALIDATION_FAILED", error.message, 400);
    }
    const msg = error instanceof Error ? error.message : "Failed to create quote";
    return jsonError("VALIDATION_FAILED", msg, 400);
  }
}
