import { getDb } from "@/db";
import { extractRequestIp, jsonData, jsonError } from "@/lib/http";
import { publicChatPostSchema } from "@/lib/schemas/conversations";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { checkPublicChatRateLimit } from "@/server/modules/conversations/guards";
import {
  ConversationError,
  getPublicChatByToken,
  postPublicChatMessage,
} from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const ip = extractRequestIp(request);
  if (!checkPublicChatRateLimit(`get:${ip}:${token.slice(0, 8)}`)) {
    return jsonError("RATE_LIMITED", "Too many requests. Please wait a minute.", 429);
  }

  try {
    const chat = await getPublicChatByToken(getDb(), token);
    if (!chat) return jsonError("NOT_FOUND", "Chat link not found.", 404);
    return jsonData(chat);
  } catch (error) {
    if (error instanceof ConversationError && error.code === "TOKEN_EXPIRED") {
      return jsonError("FORBIDDEN", error.message, 403);
    }
    console.error("Public chat GET error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Unable to load chat", 500);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const ip = extractRequestIp(request);
  if (!checkPublicChatRateLimit(`post:${ip}:${token.slice(0, 8)}`)) {
    return jsonError("RATE_LIMITED", "Too many messages. Please wait a minute.", 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = publicChatPostSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid message",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const saved = await postPublicChatMessage(db, audit, {
      rawToken: token,
      body: parsed.data.body,
    });
    return jsonData({ ok: true, optedOut: saved.optedOut, escalated: saved.escalated }, 201);
  } catch (error) {
    if (error instanceof ConversationError) {
      const status =
        error.code === "NOT_FOUND"
          ? 404
          : error.code === "TOKEN_EXPIRED"
            ? 403
            : 400;
      return jsonError(
        error.code === "TOKEN_EXPIRED" ? "FORBIDDEN" : error.code === "NOT_FOUND" ? "NOT_FOUND" : "VALIDATION_FAILED",
        error.message,
        status,
      );
    }
    console.error("Public chat POST error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Unable to send message", 500);
  }
}
