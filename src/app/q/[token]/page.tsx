import { notFound } from "next/navigation";
import { PublicQuoteClient } from "@/components/public-quote-client";
import { getDb } from "@/db";
import { formatIstTime, formatPaiseInr } from "@/server/modules/policy/service";
import { getPublicQuoteByToken } from "@/server/modules/quotes/service";

export const dynamic = "force-dynamic";

export default async function PublicQuotePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const quote = await getPublicQuoteByToken(getDb(), token);
  if (!quote) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
          SAMPLE QUOTE — NOT APPROVED BY OSWAR TECK. No real payment or e-signature.
        </div>

        <header className="mt-5 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              {quote.quoteNumber} (v{quote.versionNumber})
            </h1>
            <p className="text-sm text-slate-600">Prepared for {quote.accountName}</p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Valid until {formatIstTime(new Date(quote.validUntil))} IST</div>
            <div className="mt-1 font-semibold text-slate-900">
              Total: {formatPaiseInr(quote.totalPaise)}
            </div>
          </div>
        </header>

        {!quote.isCurrentVersion ? (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            This version (v{quote.versionNumber}) is outdated. Latest is v{quote.currentVersion}. It cannot be accepted.
          </div>
        ) : quote.isExpired ? (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            This quote version has expired and cannot be accepted.
          </div>
        ) : quote.buyerDecision ? (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            Decision recorded: <strong className="capitalize">{quote.buyerDecision.replaceAll("_", " ")}</strong>
          </div>
        ) : null}

        <table className="mt-6 min-w-full text-left text-xs">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2">Item</th>
              <th className="py-2">Qty</th>
              <th className="py-2">Unit</th>
              <th className="py-2">Disc</th>
              <th className="py-2">GST</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {quote.lineItems.map((i) => (
              <tr key={i.sku} className="border-b border-slate-100">
                <td className="py-2 font-medium text-slate-900">{i.name}</td>
                <td className="py-2">{i.quantity}</td>
                <td className="py-2">{formatPaiseInr(i.unitPricePaise)}</td>
                <td className="py-2">{i.discountPct}%</td>
                <td className="py-2">{i.taxRatePct}%</td>
                <td className="py-2 text-right font-medium">{formatPaiseInr(i.lineTotalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-wrap justify-end gap-4 text-xs text-slate-700">
          <span>Subtotal: {formatPaiseInr(quote.subtotalPaise)}</span>
          <span>Discount: -{formatPaiseInr(quote.discountPaise)}</span>
          <span>GST: {formatPaiseInr(quote.taxPaise)}</span>
          <strong className="text-sm text-slate-900">Total: {formatPaiseInr(quote.totalPaise)}</strong>
        </div>

        <PublicQuoteClient token={token} canAct={quote.canAct} />
      </div>
    </div>
  );
}
