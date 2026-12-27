import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getPipelineBoard } from "@/server/modules/pipeline/forecast";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  try {
    const board = await getPipelineBoard(getDb());
    return jsonData(board);
  } catch {
    return jsonError("INTERNAL", "Failed to load pipeline board", 500);
  }
}
