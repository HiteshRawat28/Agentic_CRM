import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createConversationSchema } from "@/lib/schemas/conversations";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  createConversation,
  listConversations,
} from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const channel = searchParams.get("channel") || undefined;
  const status = searchParams.get("status") || undefined;
  const q = searchParams.get("q") || undefined;

  try {
    const rows = await listConversations(getDb(), { channel, status, q });
    return jsonData({ conversations: rows });
  } catch (error) {
    console.error("List conversations error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load inbox", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid conversation payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const created = await createConversation(db, audit, {
      ...parsed.data,
      actorId: auth.session.user.id,
    });
    return jsonData(created, 201);
  } catch (error) {
    console.error("Create conversation error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to create conversation", 500);
  }
}
