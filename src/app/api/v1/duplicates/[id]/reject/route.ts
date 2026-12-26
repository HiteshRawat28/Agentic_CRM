import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getReviewService, handleReviewRouteError } from "@/lib/review-api";
import { rejectDuplicateSchema } from "@/lib/schemas/review";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const duplicateId = parseCampaignId(id);
  if (!duplicateId) {
    return jsonError("VALIDATION_FAILED", "Invalid duplicate id", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = rejectDuplicateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "A reason is required",
      400,
      {
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join(".") || "body",
          issue: issue.message,
        })),
      },
    );
  }

  try {
    const result = await getReviewService().rejectDuplicate({
      duplicateId,
      reason: parsed.data.reason,
      userId: auth.session.user.id,
    });
    return jsonData(result);
  } catch (error) {
    return handleReviewRouteError(error);
  }
}
