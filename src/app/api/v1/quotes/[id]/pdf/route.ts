import { getDb } from "@/db";
import { parseCampaignId, requireSession } from "@/lib/campaigns-api";
import { jsonError } from "@/lib/http";
import { formatIstTime } from "@/server/modules/policy/service";
import { buildQuotePdfBuffer } from "@/server/modules/quotes/pdf";
import { getQuoteDetail } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const quoteId = parseCampaignId(id);
  if (!quoteId) return jsonError("VALIDATION_FAILED", "Invalid quote id", 400);

  const detail = await getQuoteDetail(getDb(), quoteId);
  if (!detail) return jsonError("NOT_FOUND", "Quote not found", 404);

  const url = new URL(request.url);
  const verParam = Number(url.searchParams.get("version"));
  const ver =
    (Number.isInteger(verParam)
      ? detail.versions.find((v) => v.versionNumber === verParam)
      : detail.versions[0]) ?? detail.versions[0];
  if (!ver) return jsonError("NOT_FOUND", "Quote version not found", 404);

  const pdf = buildQuotePdfBuffer({
    quoteNumber: detail.quote.quoteNumber,
    versionNumber: ver.versionNumber,
    accountName: detail.quote.accountName,
    status: detail.quote.status,
    validUntilIst: formatIstTime(new Date(ver.validUntil)),
    lineItems: ver.lineItems,
    subtotalPaise: ver.subtotalPaise,
    discountPaise: ver.discountPaise,
    taxPaise: ver.taxPaise,
    totalPaise: ver.totalPaise,
    notes: ver.notes,
  });

  return new Response(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${detail.quote.quoteNumber}-v${ver.versionNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
