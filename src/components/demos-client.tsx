"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Calendar, Check, Clock, X } from "lucide-react";

export interface DemoBookingRow {
  id: string;
  accountId: string;
  accountName: string;
  hostKey: string;
  hostName: string;
  slotStartUtc: string;
  slotEndUtc: string;
  status: string;
  meetingTitle: string;
  mockMeetingUrl: string;
  followUpTaskId: string | null;
}

export interface DemoSlotOption {
  hostKey: string;
  hostName: string;
  slotStartUtc: string;
  slotEndUtc: string;
  labelIst: string;
  booked: boolean;
}

const STATUS_BADGE: Record<string, string> = {
  booked: "bg-blue-100 text-blue-800",
  rescheduled: "bg-slate-100 text-slate-600",
  cancelled: "bg-slate-100 text-slate-500",
  completed: "bg-emerald-100 text-emerald-800",
  missed: "bg-rose-100 text-rose-800",
};

export function DemosClient({
  initialBookings,
  initialSlots,
  accounts,
  csrfToken,
}: {
  initialBookings: DemoBookingRow[];
  initialSlots: DemoSlotOption[];
  accounts: Array<{ id: string; displayName: string }>;
  csrfToken: string;
}) {
  const router = useRouter();
  const [bookings, setBookings] = useState(initialBookings);
  const [slots, setSlots] = useState(initialSlots);
  const [view, setView] = useState<"list" | "week">("list");

  const firstOpen = slots.find((s) => !s.booked);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [selectedSlotKey, setSelectedSlotKey] = useState(
    firstOpen ? `${firstOpen.hostKey}::${firstOpen.slotStartUtc}` : "",
  );
  const [meetingTitle, setMeetingTitle] = useState("OSWAR Teck PdM Product Demo");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/v1/demos", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { bookings: DemoBookingRow[]; slots: DemoSlotOption[] };
      };
      if (json.data) {
        setBookings(json.data.bookings);
        setSlots(json.data.slots);
      }
    }
    router.refresh();
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    const [hostKey, slotStartUtc] = selectedSlotKey.split("::");
    if (!accountId || !hostKey || !slotStartUtc) {
      setError("Pick an account and an available slot.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/demos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          accountId,
          hostKey,
          slotStartUtc,
          meetingTitle: meetingTitle.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Booking failed.");
        return;
      }
      setNotice("Demo booked (MOCK calendar) and reminder task queued.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runAction(
    id: string,
    payload:
      | { action: "cancel" | "complete" | "missed" }
      | { action: "reschedule"; newHostKey: string; newSlotStartUtc: string },
  ) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/demos/${id}/action`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Action failed.");
        return;
      }
      setNotice(
        payload.action === "missed"
          ? "Marked missed — automatic follow-up task created."
          : `Demo ${payload.action} complete.`,
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
        MOCK CALENDAR — sample hosts and slots, not approved by OSWAR Teck. Double-booking is blocked atomically in PostgreSQL.
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Book Demo Slot</h2>
        </div>
        <form onSubmit={handleBook} className="grid gap-3 md:grid-cols-4 md:items-end">
          <div>
            <label htmlFor="demo-acc" className="block text-xs font-medium text-slate-700">
              Account
            </label>
            <select
              id="demo-acc"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="demo-title" className="block text-xs font-medium text-slate-700">
              Meeting Title
            </label>
            <input
              id="demo-title"
              type="text"
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="demo-slot" className="block text-xs font-medium text-slate-700">
              Slot (IST)
            </label>
            <select
              id="demo-slot"
              value={selectedSlotKey}
              onChange={(e) => setSelectedSlotKey(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {slots.map((s) => {
                const key = `${s.hostKey}::${s.slotStartUtc}`;
                return (
                  <option key={key} value={key}>
                    {s.labelIst} — {s.hostName} {s.booked ? "(BOOKED)" : ""}
                  </option>
                );
              })}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {busy ? "Booking..." : "Book Slot"}
          </button>
        </form>
        {error ? <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{error}</p> : null}
        {notice ? <p className="mt-2 text-xs font-medium text-emerald-700">{notice}</p> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Bookings ({bookings.length})
          </h2>
          <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setView("list")}
              className={`rounded-md px-3 py-1 font-medium ${view === "list" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
            >
              List View
            </button>
            <button
              type="button"
              onClick={() => setView("week")}
              className={`rounded-md px-3 py-1 font-medium ${view === "week" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
            >
              Week View
            </button>
          </div>
        </div>

        {view === "week" ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {slots.slice(0, 16).map((s) => (
              <div
                key={`${s.hostKey}::${s.slotStartUtc}`}
                className={`rounded-lg border p-3 text-xs ${
                  s.booked
                    ? "border-blue-300 bg-blue-50 text-blue-950"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <div className="font-semibold">{s.labelIst}</div>
                <div className="text-[11px] text-slate-500">{s.hostName}</div>
                <div className="mt-1 text-[10px] font-medium uppercase">
                  {s.booked ? "Booked" : "Open"}
                </div>
              </div>
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No demos booked yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Meeting / Account</th>
                  <th className="px-3 py-2 font-medium">Host</th>
                  <th className="px-3 py-2 font-medium">When (IST)</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{b.meetingTitle}</div>
                      <Link
                        href={`/accounts/${b.accountId}`}
                        className="text-[11px] text-blue-700 hover:underline"
                      >
                        {b.accountName}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{b.hostName}</td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(b.slotStartUtc))}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                          STATUS_BADGE[b.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {b.status === "booked" ? (
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runAction(b.id, { action: "complete" })}
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-800"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Done
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runAction(b.id, { action: "missed" })}
                            className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-900"
                          >
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Missed
                          </button>
                          {slots.find((s) => !s.booked) ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const nextOpen = slots.find((s) => !s.booked)!;
                                void runAction(b.id, {
                                  action: "reschedule",
                                  newHostKey: nextOpen.hostKey,
                                  newSlotStartUtc: nextOpen.slotStartUtc,
                                });
                              }}
                              className="rounded border border-blue-300 bg-blue-50 px-2 py-1 text-[10px] font-medium text-blue-800"
                            >
                              Resched.
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runAction(b.id, { action: "cancel" })}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-medium text-slate-700"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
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
