import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createActivitySchema } from "@/lib/schemas/core";
import { createActivity } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const accountId = parseCampaignId(id);
  if (!accountId) return jsonError("VALIDATION_FAILED", "Invalid account id", 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid activity payload",
      400,
    );
  }

  try {
    const db = getDb();
    const [acct] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.id, accountId))
      .limit(1);
    if (!acct) return jsonError("NOT_FOUND", "Account not found", 404);

    const activity = await createActivity(db, {
      accountId,
      opportunityId: parsed.data.opportunityId,
      contactId: parsed.data.contactId,
      type: parsed.data.type,
      direction: parsed.data.type === "note" ? "internal" : "outbound",
      summary: parsed.data.summary,
      body: parsed.data.body,
      actorType: "user",
      actorId: auth.session.user.id,
    });
    return jsonData(activity, 201);
  } catch (error) {
    console.error("Create activity error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to save activity", 500);
  }
}
