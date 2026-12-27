import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { listPipelineStages } from "@/server/modules/core/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const stages = await listPipelineStages(getDb());
    return jsonData({ stages });
  } catch (error) {
    console.error("List stages error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Failed to load pipeline stages", 500);
  }
}
