"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PublicQuoteClient({
  token,
  canAct,
}: {
  token: string;
  canAct: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!canAct) return null;

  async function decide(decision: "accepted" | "rejected" | "changes_requested") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/public/quotes/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note: note.trim() || null }),
      });
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not submit decision.");
        return;
      }
      setDone(`Decision recorded: ${decision.replaceAll("_", " ")}.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-3 border-t border-slate-200 pt-5">
      <textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional note or requested changes..."
        className="block w-full rounded-lg border border-slate-300 p-2.5 text-sm"
      />
      {error ? <p role="alert" className="text-xs font-medium text-rose-700">{error}</p> : null}
      {done ? <p className="text-xs font-medium text-emerald-700">{done}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void decide("accepted")}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Accept Quote
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void decide("changes_requested")}
          className="rounded-lg border border-amber-400 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-950 hover:bg-amber-100"
        >
          Request Changes
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void decide("rejected")}
          className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
        >
          Reject
        </button>
      </div>
    </div>
  );
}
