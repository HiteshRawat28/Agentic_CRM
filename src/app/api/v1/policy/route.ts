import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { policyUpdateSchema } from "@/lib/schemas/core";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import {
  getPolicySettings,
  updatePolicySettings,
} from "@/server/modules/policy/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const policy = await getPolicySettings(getDb());
    return jsonData(policy);
  } catch (error) {
    console.error("Get policy error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load policy settings", 500);
  }
}

export async function PUT(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = policyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid policy payload",
      400,
    );
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const updated = await updatePolicySettings(db, audit, {
      ...parsed.data,
      actorId: auth.session.user.id,
    });
    return jsonData(updated);
  } catch (error) {
    console.error("Update policy error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to update policy settings", 500);
  }
}
