"use client";

import { useState } from "react";
import { CheckCircle2, Save } from "lucide-react";
import type { PolicyConfig, PolicyMode } from "@/server/modules/policy/service";

const DAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

export function PolicySettingsClient({
  initialPolicy,
  csrfToken,
}: {
  initialPolicy: PolicyConfig;
  csrfToken: string;
}) {
  const [mode, setMode] = useState<PolicyMode>(initialPolicy.mode);
  const [start, setStart] = useState(initialPolicy.businessHoursStart);
  const [end, setEnd] = useState(initialPolicy.businessHoursEnd);
  const [days, setDays] = useState<number[]>(initialPolicy.businessDays);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleDay(day: number) {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/policy", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          mode,
          businessHoursStart: start,
          businessHoursEnd: end,
          businessDays: days,
          requireApprovalForExternal: mode === "copilot",
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to save policy settings.");
        return;
      }
      setNotice("Shared outbound policy updated. Applies immediately across voice, messaging, follow-ups, and quotes.");
    } catch {
      setError("Network error while saving policy.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div>
        <div className="text-xs font-medium text-slate-700">Agent Operating Mode</div>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <label
            className={`cursor-pointer rounded-lg border p-3 text-xs ${
              mode === "autonomous"
                ? "border-blue-600 bg-blue-50"
                : "border-slate-200"
            }`}
          >
            <input
              type="radio"
              name="policy-mode"
              value="autonomous"
              checked={mode === "autonomous"}
              onChange={() => setMode("autonomous")}
              className="mr-2"
            />
            <strong className="text-slate-900">Autonomous (default)</strong>
            <p className="mt-1 text-slate-600">
              Allowed actions run automatically inside IST business hours if not opted out.
            </p>
          </label>
          <label
            className={`cursor-pointer rounded-lg border p-3 text-xs ${
              mode === "copilot"
                ? "border-blue-600 bg-blue-50"
                : "border-slate-200"
            }`}
          >
            <input
              type="radio"
              name="policy-mode"
              value="copilot"
              checked={mode === "copilot"}
              onChange={() => setMode("copilot")}
              className="mr-2"
            />
            <strong className="text-slate-900">Copilot</strong>
            <p className="mt-1 text-slate-600">
              Customer-facing actions require explicit human approval before sending.
            </p>
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bh-start" className="block text-xs font-medium text-slate-700">
            Business Hours Start (Asia/Kolkata)
          </label>
          <input
            id="bh-start"
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div>
          <label htmlFor="bh-end" className="block text-xs font-medium text-slate-700">
            Business Hours End (Asia/Kolkata)
          </label>
          <input
            id="bh-end"
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      <div>
        <div className="text-xs font-medium text-slate-700">Business Days</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => toggleDay(d.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                days.includes(d.value)
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={saving || days.length === 0}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        <span>{saving ? "Saving..." : "Save Policy"}</span>
      </button>
    </form>
  );
}
