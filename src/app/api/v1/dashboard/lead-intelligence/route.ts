import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { createDashboardService } from "@/server/modules/dashboard/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const counts = await createDashboardService({ db: getDb() }).getCounts();
    return jsonData(counts);
  } catch (error) {
    console.error(
      "Dashboard error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Unable to load dashboard counts", 500);
  }
}
