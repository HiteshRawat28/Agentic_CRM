"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Download, Link2, PackagePlus, Receipt, X } from "lucide-react";

export function QuoteDetailClient({
  quoteId,
  latestVersionId,
  latestVersionNumber,
  latestTotalPaise,
  discountPending,
  csrfToken,
}: {
  quoteId: string;
  latestVersionId: string;
  latestVersionNumber: number;
  latestTotalPaise: number;
  discountPending: boolean;
  csrfToken: string;
}) {
  const router = useRouter();
  const [buyerLink, setBuyerLink] = useState<string | null>(null);
  const [poNumber, setPoNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function discountReview(decision: "approve" | "reject") {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/quotes/${quoteId}/discount-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ decision }),
      });
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to update discount approval.");
        return;
      }
      setNotice(`Discount ${decision === "approve" ? "approved" : "rejected"}.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function createBuyerLink() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/quotes/${quoteId}/buyer-link`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { path: string };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.path) {
        setError(json?.error?.message ?? "Could not issue buyer link.");
        return;
      }
      setBuyerLink(`${window.location.origin}${json.data.path}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function recordPo() {
    if (!poNumber.trim()) {
      setError("Enter the buyer PO number.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          kind: "buyer_po",
          quoteId,
          quoteVersionId: latestVersionId,
          poNumber: poNumber.trim(),
          amountPaise: latestTotalPaise,
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setError(json?.error?.message ?? "Failed to record PO.");
        return;
      }
      setPoNumber("");
      setNotice("Buyer PO recorded (separate record from Sales Order). View under Orders.");
    } finally {
      setBusy(false);
    }
  }

  async function createOrder() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          kind: "sales_order",
          quoteId,
          quoteVersionId: latestVersionId,
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to create sales order.");
        return;
      }
      router.push("/orders");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          {notice}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <a
          href={`/api/v1/quotes/${quoteId}/pdf?version=${latestVersionNumber}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download PDF (v{latestVersionNumber})
        </a>

        <button
          type="button"
          disabled={busy}
          onClick={() => void createBuyerLink()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          Create Buyer Review Link
        </button>

        {discountPending ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void discountReview("approve")}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Approve Discount
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void discountReview("reject")}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Reject Discount
            </button>
          </>
        ) : null}

        <button
          type="button"
          disabled={busy}
          onClick={() => void createOrder()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          Create Sales Order
        </button>
      </div>

      {buyerLink ? (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs">
          <div className="font-semibold text-blue-900">Buyer Review Link (public, expiring):</div>
          <a href={buyerLink} target="_blank" rel="noreferrer" className="break-all font-mono text-blue-700 underline">
            {buyerLink}
          </a>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
        <Receipt className="h-4 w-4 text-slate-600" aria-hidden="true" />
        <input
          type="text"
          value={poNumber}
          onChange={(e) => setPoNumber(e.target.value)}
          placeholder="Buyer PO # (e.g. PO-IND-2026-88)"
          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void recordPo()}
          className="rounded border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-100"
        >
          Record Buyer PO
        </button>
      </div>
    </div>
  );
}
