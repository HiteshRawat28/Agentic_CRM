import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getImportsService, handleImportRouteError } from "@/lib/imports-api";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const importId = parseCampaignId(id);
  if (!importId) {
    return jsonError("VALIDATION_FAILED", "Invalid import id", 400);
  }

  const { searchParams } = new URL(request.url);
  try {
    if (searchParams.get("download") === "errors") {
      const csv = await getImportsService().exportErrorReportCsv(importId);
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="import-${importId}-report.csv"`,
        },
      });
    }

    const report = await getImportsService().getImportReport(importId);
    return jsonData(report);
  } catch (error) {
    return handleImportRouteError(error);
  }
}
