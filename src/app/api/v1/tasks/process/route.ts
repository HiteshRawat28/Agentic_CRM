import crypto from "node:crypto";
import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { processDueTasksBatch } from "@/server/modules/tasks/processor";

export const dynamic = "force-dynamic";

function verifyCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return false;
  const supplied = auth.slice(7).trim();
  const a = Buffer.from(secret, "utf8");
  const b = Buffer.from(supplied, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!verifyCronSecret(request)) {
    const auth = await requireSession(request);
    if ("response" in auth) return auth.response;
  }

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await processDueTasksBatch(db, audit, {
      workerId: `cron-${Date.now()}`,
      limit: 25,
    });
    return jsonData(result);
  } catch (error) {
    console.error("Cron process tasks error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to process due tasks", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    bypassBusinessHours?: boolean;
  };

  try {
    const db = getDb();
    const audit = createAuditService(createAuditRepository(db));
    const result = await processDueTasksBatch(db, audit, {
      workerId: `manual-${auth.session.user.id.slice(0, 8)}-${Date.now()}`,
      limit: 25,
      bypassBusinessHours: Boolean(body?.bypassBusinessHours),
      actorId: auth.session.user.id,
    });
    return jsonData(result);
  } catch (error) {
    console.error("Process tasks error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to process due tasks", 500);
  }
}
