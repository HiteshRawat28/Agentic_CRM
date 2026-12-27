import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { QuoteDetailClient } from "@/components/quote-detail-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { formatIstTime, formatPaiseInr } from "@/server/modules/policy/service";
import { getQuoteDetail } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export default async function QuoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const quoteId = parseCampaignId(id);
  if (!quoteId) notFound();

  const detail = await getQuoteDetail(getDb(), quoteId);
  if (!detail) notFound();

  const latest = detail.versions[0]!;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/quotes" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Quotes</span>
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{detail.quote.quoteNumber}</h1>
          <p className="mt-1 text-sm text-slate-600">
            <Link href={`/accounts/${detail.quote.accountId}`} className="text-blue-700 hover:underline">
              {detail.quote.accountName}
            </Link>{" "}
            · Current: v{detail.quote.currentVersion} · Status:{" "}
            <strong className="capitalize">{detail.quote.status.replaceAll("_", " ")}</strong>
          </p>
        </div>
        <div className="text-right">
          <div className="text-xl font-semibold text-slate-900">{formatPaiseInr(latest.totalPaise)}</div>
          <div className="text-[11px] text-amber-800">Sample pricing, not approved by OSWAR Teck</div>
        </div>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <QuoteDetailClient
          quoteId={detail.quote.id}
          latestVersionId={latest.id}
          latestVersionNumber={latest.versionNumber}
          latestTotalPaise={latest.totalPaise}
          discountPending={latest.discountApprovalStatus === "pending_approval"}
          csrfToken={session.csrfToken}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Immutable Version History</h2>
        {detail.versions.map((v) => (
          <div key={v.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="font-semibold text-slate-900">
                Version v{v.versionNumber} {v.versionNumber === detail.quote.currentVersion ? "(Current)" : "(Outdated)"}
              </div>
              <div className="text-slate-600">
                Valid until {formatIstTime(new Date(v.validUntil))} IST · Discount: {v.discountApprovalStatus.replaceAll("_", " ")}
                {v.buyerDecision ? ` · Buyer: ${v.buyerDecision}` : ""}
              </div>
            </div>
            <table className="mt-3 min-w-full text-left">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1">SKU / Product</th>
                  <th className="py-1">Qty</th>
                  <th className="py-1">Unit Price</th>
                  <th className="py-1">Disc</th>
                  <th className="py-1">GST</th>
                  <th className="py-1 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {v.lineItems.map((item) => (
                  <tr key={item.sku} className="border-t border-slate-100">
                    <td className="py-1.5 font-medium text-slate-900">{item.name}</td>
                    <td className="py-1.5">{item.quantity}</td>
                    <td className="py-1.5">{formatPaiseInr(item.unitPricePaise)}</td>
                    <td className="py-1.5">{item.discountPct}%</td>
                    <td className="py-1.5">{item.taxRatePct}%</td>
                    <td className="py-1.5 text-right font-medium">{formatPaiseInr(item.lineTotalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex flex-wrap justify-end gap-4 border-t border-slate-100 pt-2 text-slate-700">
              <span>Subtotal: {formatPaiseInr(v.subtotalPaise)}</span>
              <span>Discount: -{formatPaiseInr(v.discountPaise)}</span>
              <span>GST: {formatPaiseInr(v.taxPaise)}</span>
              <strong className="text-slate-900">Total: {formatPaiseInr(v.totalPaise)}</strong>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
