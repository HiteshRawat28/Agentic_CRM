import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getReviewService, handleReviewRouteError } from "@/lib/review-api";
import { reviewEvidenceSchema } from "@/lib/schemas/review";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const evidenceId = parseCampaignId(id);
  if (!evidenceId) {
    return jsonError("VALIDATION_FAILED", "Invalid evidence id", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = reviewEvidenceSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid evidence review payload",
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
    const updated = await getReviewService().reviewEvidence({
      evidenceId,
      reviewStatus: parsed.data.reviewStatus,
      reason: parsed.data.reason,
      userId: auth.session.user.id,
    });
    return jsonData(updated);
  } catch (error) {
    return handleReviewRouteError(error);
  }
}
