import { getDb } from "@/db";
import { extractRequestIp, jsonData, jsonError } from "@/lib/http";
import { buyerDecisionSchema } from "@/lib/schemas/quotes";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { checkPublicChatRateLimit } from "@/server/modules/conversations/guards";
import {
  getPublicQuoteByToken,
  QuoteError,
  submitBuyerQuoteDecision,
} from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  if (!checkPublicChatRateLimit(`qget:${extractRequestIp(request)}:${token.slice(0, 8)}`)) {
    return jsonError("RATE_LIMITED", "Too many requests", 429);
  }
  const quote = await getPublicQuoteByToken(getDb(), token);
  if (!quote) return jsonError("NOT_FOUND", "Quote link not found", 404);
  return jsonData(quote);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  if (!checkPublicChatRateLimit(`qpost:${extractRequestIp(request)}:${token.slice(0, 8)}`)) {
    return jsonError("RATE_LIMITED", "Too many requests", 429);
  }
  const body = await request.json().catch(() => null);
  const parsed = buyerDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_FAILED", "Invalid decision", 400);
  }
  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const res = await submitBuyerQuoteDecision(db, audit, {
      rawToken: token,
      decision: parsed.data.decision,
      note: parsed.data.note,
    });
    return jsonData(res);
  } catch (error) {
    if (error instanceof QuoteError) {
      const status = error.code === "NOT_FOUND" ? 404 : 409;
      return jsonError(
        error.code === "NOT_FOUND" ? "NOT_FOUND" : "INVALID_STATE",
        error.message,
        status,
      );
    }
    return jsonError("INTERNAL", "Failed to record decision", 500);
  }
}
