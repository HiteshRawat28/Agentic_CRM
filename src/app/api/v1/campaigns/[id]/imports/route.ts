import {
  parseCampaignId,
  requireSession,
} from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { getImportsService, handleImportRouteError } from "@/lib/imports-api";
import { MAX_CSV_BYTES } from "@/server/modules/imports/csv";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const campaignId = parseCampaignId(id);
  if (!campaignId) {
    return jsonError("VALIDATION_FAILED", "Invalid campaign id", 400);
  }

  const contentType = request.headers.get("content-type") ?? "";
  let filename = "upload.csv";
  let csvText = "";
  let columnMapping: Record<string, string> | undefined;

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return jsonError("VALIDATION_FAILED", "CSV file is required", 400);
    }
    if (file.size > MAX_CSV_BYTES) {
      return jsonError("VALIDATION_FAILED", "CSV file exceeds 5 MB limit", 400);
    }
    filename = file.name || "upload.csv";
    csvText = await file.text();
    const rawMap = form.get("columnMapping");
    if (typeof rawMap === "string" && rawMap.trim()) {
      try {
        columnMapping = JSON.parse(rawMap) as Record<string, string>;
      } catch {
        return jsonError("VALIDATION_FAILED", "Invalid columnMapping JSON", 400);
      }
    }
  } else {
    let body: { filename?: string; csvText?: string; columnMapping?: Record<string, string> };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
    }
    if (!body.csvText || typeof body.csvText !== "string") {
      return jsonError("VALIDATION_FAILED", "csvText is required", 400);
    }
    filename = body.filename || "upload.csv";
    csvText = body.csvText;
    columnMapping = body.columnMapping;
  }

  try {
    const preview = await getImportsService().createImportPreview({
      campaignId,
      filename,
      csvText,
      columnMapping,
      userId: auth.session.user.id,
    });
    return jsonData(preview, 201);
  } catch (error) {
    return handleImportRouteError(error);
  }
}
