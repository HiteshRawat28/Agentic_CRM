import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getImportsService, handleImportRouteError } from "@/lib/imports-api";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey) {
    return jsonError(
      "VALIDATION_FAILED",
      "Idempotency-Key header is required",
      400,
    );
  }

  const { id } = await context.params;
  const importId = parseCampaignId(id);
  if (!importId) {
    return jsonError("VALIDATION_FAILED", "Invalid import id", 400);
  }

  let columnMapping: Record<string, string> | undefined;
  const text = await request.text();
  if (text.trim()) {
    try {
      const parsed = JSON.parse(text) as {
        columnMapping?: Record<string, string>;
      };
      columnMapping = parsed.columnMapping;
    } catch {
      return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
    }
  }

  try {
    const result = await getImportsService().confirmImport({
      importId,
      userId: auth.session.user.id,
      idempotencyKey,
      columnMapping,
    });
    return jsonData(result);
  } catch (error) {
    return handleImportRouteError(error);
  }
}
