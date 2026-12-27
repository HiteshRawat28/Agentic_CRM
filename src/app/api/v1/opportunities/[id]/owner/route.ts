import { z } from "zod";
import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { reassignOpportunityOwner } from "@/server/modules/pipeline/forecast";

export const dynamic = "force-dynamic";

const ownerSchema = z.object({
  toOwnerId: z.uuid("Select a valid owner"),
  reason: z.string().trim().min(3, "Reason is required (min 3 chars)").max(300),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const oppId = parseCampaignId(id);
  if (!oppId) return jsonError("VALIDATION_FAILED", "Invalid opportunity id", 400);

  const body = await request.json().catch(() => null);
  const parsed = ownerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid owner reassignment",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const res = await reassignOpportunityOwner(db, audit, {
      opportunityId: oppId,
      toOwnerId: parsed.data.toOwnerId,
      reason: parsed.data.reason,
      actorId: auth.session.user.id,
    });
    return jsonData(res);
  } catch (error) {
    return jsonError(
      "VALIDATION_FAILED",
      error instanceof Error ? error.message : "Failed to reassign owner",
      400,
    );
  }
}
