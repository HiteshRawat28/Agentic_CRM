"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileText, Plus } from "lucide-react";

interface ProductOption {
  sku: string;
  name: string;
  unitPricePaise: number;
  maxDiscountPct: number;
  taxRatePct: number;
}

interface QuoteRow {
  id: string;
  quoteNumber: string;
  accountId: string;
  accountName: string;
  currentVersion: number;
  status: string;
  createdAt: string;
}

function fmtInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export function QuotesClient({
  initialQuotes,
  products,
  accounts,
  csrfToken,
}: {
  initialQuotes: QuoteRow[];
  products: ProductOption[];
  accounts: Array<{ id: string; displayName: string }>;
  csrfToken: string;
}) {
  const router = useRouter();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [sku, setSku] = useState(products[0]?.sku ?? "");
  const [quantity, setQuantity] = useState(1);
  const [discountPct, setDiscountPct] = useState(0);
  const [validDays, setValidDays] = useState(14);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProduct = products.find((p) => p.sku === sku);
  const overLimit = selectedProduct ? discountPct > selectedProduct.maxDiscountPct : false;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/quotes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          accountId,
          validDays,
          notes: notes.trim() || null,
          lines: [{ sku, quantity, discountPct }],
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { quote: { id: string } };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.quote?.id) {
        setError(json?.error?.message ?? "Failed to create quote.");
        return;
      }
      router.push(`/quotes/${json.data.quote.id}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
        SAMPLE CATALOGUE, PRICES, DISCOUNT LIMITS &amp; GST (18%) — sample, not approved by OSWAR Teck. Unit prices are strictly server-computed from the catalogue (callers and AI cannot set prices).
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Create Quote</h2>
        </div>
        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-5 md:items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700">Account</label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.displayName}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Catalogue Product (fixed price)</label>
            <select
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.name} — {fmtInr(p.unitPricePaise)} (max disc {p.maxDiscountPct}%)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Qty</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Discount %</label>
            <input
              type="number"
              min={0}
              max={100}
              value={discountPct}
              onChange={(e) => setDiscountPct(Number(e.target.value) || 0)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional quote notes..."
              className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <input
              type="number"
              min={1}
              max={90}
              value={validDays}
              onChange={(e) => setValidDays(Number(e.target.value) || 14)}
              aria-label="Valid days"
              className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? "Creating..." : "Create v1"}</span>
          </button>
        </form>
        {overLimit ? (
          <p className="mt-2 text-xs font-medium text-amber-800">
            Discount exceeds {selectedProduct?.maxDiscountPct}% limit — quote will wait for approval before buyer review.
          </p>
        ) : null}
        {error ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Quotes ({initialQuotes.length})
        </h2>
        {initialQuotes.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No quotes yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Quote #</th>
                  <th className="px-3 py-2 font-medium">Account</th>
                  <th className="px-3 py-2 font-medium">Version</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {initialQuotes.map((q) => (
                  <tr key={q.id}>
                    <td className="px-3 py-2.5 font-mono font-medium text-slate-900">{q.quoteNumber}</td>
                    <td className="px-3 py-2.5 text-slate-700">{q.accountName}</td>
                    <td className="px-3 py-2.5 text-slate-600">v{q.currentVersion}</td>
                    <td className="px-3 py-2.5 capitalize">{q.status.replaceAll("_", " ")}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Link href={`/quotes/${q.id}`} className="font-medium text-blue-700 hover:underline">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
