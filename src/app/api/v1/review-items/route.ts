import { requireSession } from "@/lib/campaigns-api";
import { jsonData } from "@/lib/http";
import { getReviewService, handleReviewRouteError } from "@/lib/review-api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  try {
    const items = await getReviewService().listReviewItems();
    return jsonData(items);
  } catch (error) {
    return handleReviewRouteError(error);
  }
}
