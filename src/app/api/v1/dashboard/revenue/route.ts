import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getUnifiedRevenueDashboard } from "@/server/modules/pipeline/forecast";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  try {
    const summary = await getUnifiedRevenueDashboard(getDb());
    return jsonData(summary);
  } catch {
    return jsonError("INTERNAL", "Failed to load revenue dashboard", 500);
  }
}
