"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MessageSquarePlus, PhoneCall, Briefcase, CheckSquare } from "lucide-react";
import type { TimelineEntry } from "@/server/modules/core/service";

export function AccountTimelineClient({
  accountId,
  accountName,
  timeline,
  csrfToken,
}: {
  accountId: string;
  accountName: string;
  timeline: TimelineEntry[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (summary.trim().length < 2) {
      setError("Enter a short note summary.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/accounts/${accountId}/activities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          type: "note",
          summary: summary.trim(),
          body: body.trim() || null,
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(json?.error?.message ?? "Failed to add note.");
        return;
      }
      setSummary("");
      setBody("");
      router.refresh();
    } catch {
      setError("Network error while saving note.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Add Internal Note ({accountName})
          </h2>
        </div>
        <form onSubmit={handleAddNote} className="space-y-3">
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Short summary (e.g. Plant manager asked about furnace sensors)"
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Optional details..."
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          {error ? (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Add Note"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Unified Account Timeline ({timeline.length})
        </h2>
        {timeline.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
            No timeline activity or calls recorded for this account yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {timeline.map((item) => (
              <li
                key={item.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    {item.type === "call" ? (
                      <PhoneCall className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    ) : item.type === "stage_change" ? (
                      <Briefcase className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    ) : item.type === "task" ? (
                      <CheckSquare className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
                    ) : null}
                    <span>{item.summary}</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {new Intl.DateTimeFormat("en-IN", {
                      timeZone: "Asia/Kolkata",
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(item.occurredAt))}{" "}
                    IST
                  </span>
                </div>
                {item.body ? (
                  <p className="mt-1.5 whitespace-pre-wrap text-slate-700">
                    {item.body}
                  </p>
                ) : null}
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="uppercase">{item.type.replaceAll("_", " ")}</span>
                  {item.direction ? <span>{item.direction}</span> : null}
                  {item.href ? (
                    <Link href={item.href} className="font-medium text-blue-700 hover:underline">
                      Open record
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
