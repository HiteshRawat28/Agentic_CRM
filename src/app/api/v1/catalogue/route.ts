import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { listCatalogueProducts } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  try {
    const products = await listCatalogueProducts(getDb());
    return jsonData({ products });
  } catch {
    return jsonError("INTERNAL", "Failed to load catalogue", 500);
  }
}
