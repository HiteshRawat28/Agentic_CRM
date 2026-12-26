import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { getContactsService } from "@/lib/contacts-api";
import { jsonData, jsonError } from "@/lib/http";
import { getReviewService, handleReviewRouteError } from "@/lib/review-api";
import {
  clearLeadOverrideSchema,
  setLeadOverrideSchema,
} from "@/lib/schemas/review";

export const dynamic = "force-dynamic";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const leadId = parseCampaignId(id);
  if (!leadId) {
    return jsonError("VALIDATION_FAILED", "Invalid lead id", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = setLeadOverrideSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid override payload",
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
    const [detail, contacts] = await Promise.all([
      getReviewService().setLeadOverride({
        leadId,
        status: parsed.data.status,
        reason: parsed.data.reason,
        userId: auth.session.user.id,
      }),
      getContactsService().listContactsForLead(leadId),
    ]);
    return jsonData({ ...detail, contacts });
  } catch (error) {
    return handleReviewRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const leadId = parseCampaignId(id);
  if (!leadId) {
    return jsonError("VALIDATION_FAILED", "Invalid lead id", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = clearLeadOverrideSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "A reason is required to remove override",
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
    const [detail, contacts] = await Promise.all([
      getReviewService().clearLeadOverride({
        leadId,
        reason: parsed.data.reason,
        userId: auth.session.user.id,
      }),
      getContactsService().listContactsForLead(leadId),
    ]);
    return jsonData({ ...detail, contacts });
  } catch (error) {
    return handleReviewRouteError(error);
  }
}
