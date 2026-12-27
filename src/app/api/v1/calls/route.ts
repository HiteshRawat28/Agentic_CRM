import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { listCalls, listOptOuts } from "@/server/modules/calls/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const db = getDb();
    const [calls, optOuts] = await Promise.all([
      listCalls(db, 50),
      listOptOuts(db, 50),
    ]);
    return jsonData({ calls, optOuts });
  } catch (error) {
    console.error(
      "List calls error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError("INTERNAL", "Failed to load call history", 500);
  }
}
