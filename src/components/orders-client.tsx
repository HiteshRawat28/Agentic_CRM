"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreditCard, Truck } from "lucide-react";

interface BuyerPoRow {
  id: string;
  accountName: string;
  quoteId: string;
  poNumber: string;
  amountPaise: number;
  status: string;
  receivedAt: string;
}

interface SalesOrderRow {
  id: string;
  accountId: string;
  accountName: string;
  quoteId: string;
  orderNumber: string;
  totalPaise: number;
  paidPaise: number;
  remainingPaise: number;
  paymentStatus: string;
  deliveryStatus: string;
  renewalDueAt: string | null;
}

function fmtInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

const PAY_BADGE: Record<string, string> = {
  unpaid: "bg-slate-100 text-slate-700",
  partially_paid: "bg-amber-100 text-amber-900",
  paid: "bg-emerald-100 text-emerald-800",
};

export function OrdersClient({
  buyerPos,
  salesOrders,
  csrfToken,
}: {
  buyerPos: BuyerPoRow[];
  salesOrders: SalesOrderRow[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [payAmount, setPayAmount] = useState<Record<string, string>>({});
  const [payRef, setPayRef] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function recordPayment(orderId: string) {
    const rupees = Number(payAmount[orderId] ?? "0");
    if (!Number.isFinite(rupees) || rupees <= 0) {
      setError("Enter a positive payment amount in INR.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          amountRupees: rupees,
          method: "mock_neft",
          reference: (payRef[orderId] || `MOCK-NEFT-${Date.now()}`).trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Payment failed.");
        return;
      }
      setNotice("Mock payment recorded.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handoff(orderId: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/handoff`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      if (!res.ok) {
        setError("Handoff failed.");
        return;
      }
      setNotice("Handed off to delivery — created expansion (+90d) and renewal (+330d) tasks.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
        MOCK PAYMENTS ONLY — no real money moves. Buyer POs and Sales Orders are stored as separate records.
      </div>
      {error ? <p role="alert" className="text-xs font-medium text-rose-700">{error}</p> : null}
      {notice ? <p className="text-xs font-medium text-emerald-700">{notice}</p> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Sales Orders ({salesOrders.length})
        </h2>
        {salesOrders.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No sales orders yet. Create one from an approved quote.
          </p>
        ) : (
          <div className="space-y-4">
            {salesOrders.map((o) => (
              <div key={o.id} className="rounded-lg border border-slate-200 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-semibold text-slate-900">{o.orderNumber}</span>
                    <span className="ml-2 text-slate-600">{o.accountName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${PAY_BADGE[o.paymentStatus] ?? ""}`}>
                      {o.paymentStatus.replaceAll("_", " ")}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium capitalize text-blue-800">
                      {o.deliveryStatus.replaceAll("_", " ")}
                    </span>
                  </div>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-3 text-slate-700">
                  <div>Total: <strong>{fmtInr(o.totalPaise)}</strong></div>
                  <div>Paid (Mock): <strong className="text-emerald-800">{fmtInr(o.paidPaise)}</strong></div>
                  <div>Remaining: <strong>{fmtInr(o.remainingPaise)}</strong></div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    type="number"
                    min="1"
                    placeholder="Amount INR (partial OK)"
                    value={payAmount[o.id] ?? ""}
                    onChange={(e) => setPayAmount((p) => ({ ...p, [o.id]: e.target.value }))}
                    className="w-44 rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Mock ref (optional)"
                    value={payRef[o.id] ?? ""}
                    onChange={(e) => setPayRef((p) => ({ ...p, [o.id]: e.target.value }))}
                    className="w-40 rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void recordPayment(o.id)}
                    className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    Record Mock Payment
                  </button>
                  {o.deliveryStatus === "pending_handoff" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handoff(o.id)}
                      className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-3 py-1.5 font-medium text-blue-800 hover:bg-blue-100"
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      Hand Off to Delivery
                    </button>
                  ) : null}
                  <Link href={`/quotes/${o.quoteId}`} className="ml-auto text-blue-700 hover:underline">
                    View Quote
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Buyer Purchase Orders ({buyerPos.length}) — Separate Record
        </h2>
        {buyerPos.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No buyer POs recorded yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">PO #</th>
                <th className="px-3 py-2">Account</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {buyerPos.map((po) => (
                <tr key={po.id}>
                  <td className="px-3 py-2 font-mono font-medium">{po.poNumber}</td>
                  <td className="px-3 py-2">{po.accountName}</td>
                  <td className="px-3 py-2">{fmtInr(po.amountPaise)}</td>
                  <td className="px-3 py-2 capitalize">{po.status}</td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`/quotes/${po.quoteId}`} className="text-blue-700 hover:underline">Quote</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
