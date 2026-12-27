"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, RotateCcw, Save } from "lucide-react";

export function CallSettingsClient({
  initialPrompt,
  defaultPrompt,
  initialUpdatedAt,
  initialIsDefault,
  csrfToken,
}: {
  initialPrompt: string;
  defaultPrompt: string;
  initialUpdatedAt: string | null;
  initialIsDefault: boolean;
  csrfToken: string;
}) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [isDefault, setIsDefault] = useState(initialIsDefault);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function savePrompt(reset = false) {
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/calls/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(
          reset ? { reset: true } : { systemPrompt: prompt },
        ),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: {
          systemPrompt: string;
          isDefault: boolean;
          updatedAt: string | null;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setError(body?.error?.message ?? "Failed to save prompt settings.");
        return;
      }

      setPrompt(body.data.systemPrompt);
      setIsDefault(body.data.isDefault);
      setUpdatedAt(body.data.updatedAt);
      setNotice(
        reset
          ? "Reset to default Asha prompt."
          : "Saved shared system prompt. The next browser or phone call will use it immediately.",
      );
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/calls"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Voice Agent Demo</span>
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Shared System Prompt (Browser &amp; Phone)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Stored once in PostgreSQL (<code>voice_agent_settings</code>) and
              locked into every call. Runtime account/contact context is
              appended as untrusted CRM data.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              isDefault
                ? "bg-emerald-100 text-emerald-800"
                : "bg-blue-100 text-blue-800"
            }`}
          >
            {isDefault ? "Default Asha prompt" : "Customized"}
          </span>
        </div>

        <div className="mt-4">
          <label
            htmlFor="voice-system-prompt"
            className="block text-xs font-medium text-slate-700"
          >
            System Prompt
          </label>
          <textarea
            id="voice-system-prompt"
            rows={14}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-hidden"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>{prompt.length} / 6000 characters</span>
            <span>
              {updatedAt
                ? `Last updated: ${new Date(updatedAt).toLocaleString()}`
                : "Using seeded default"}
            </span>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        ) : null}

        {notice ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving || prompt.trim().length < 20}
            onClick={() => void savePrompt(false)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Shared Prompt"}</span>
          </button>

          <button
            type="button"
            disabled={saving || prompt.trim() === defaultPrompt.trim()}
            onClick={() => void savePrompt(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset to Default Asha Prompt</span>
          </button>
        </div>
      </section>
    </div>
  );
}
