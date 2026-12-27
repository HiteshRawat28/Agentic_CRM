"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, Play, Plus, X } from "lucide-react";

export interface TaskListItem {
  id: string;
  accountId: string | null;
  accountName: string | null;
  opportunityId: string | null;
  opportunityTitle: string | null;
  taskType: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: string;
}

export function TasksClient({
  initialTasks,
  accounts,
  csrfToken,
}: {
  initialTasks: TaskListItem[];
  accounts: Array<{ id: string; displayName: string }>;
  csrfToken: string;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [title, setTitle] = useState("");
  const [taskType, setTaskType] = useState("follow_up");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [dueAt, setDueAt] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(false);
  const [bypassHours, setBypassHours] = useState(false);
  const [processNotice, setProcessNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/v1/tasks", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { data?: { tasks: TaskListItem[] } };
      if (json.data) setTasks(json.data.tasks);
    }
    router.refresh();
  }, [router]);

  const handleProcessDue = useCallback(async () => {
    setProcessing(true);
    setProcessNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/tasks/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ bypassBusinessHours: bypassHours }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: {
          claimed: number;
          sent: number;
          skippedDuplicate: number;
          cancelledOptOut: number;
          deferredPolicy: number;
        };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        setError(json?.error?.message ?? "Failed to process due tasks.");
        return;
      }
      const d = json.data;
      setProcessNotice(
        `Processed: ${d.claimed} claimed · ${d.sent} sent (mock) · ${d.skippedDuplicate} duplicate skipped · ${d.cancelledOptOut} cancelled (opt-out) · ${d.deferredPolicy} deferred (policy)`,
      );
      await refresh();
    } finally {
      setProcessing(false);
    }
  }, [bypassHours, csrfToken, refresh]);

  useEffect(() => {
    if (!autoPoll) return;
    const id = setInterval(() => void refresh(), 15_000);
    return () => clearInterval(id);
  }, [autoPoll, refresh]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError("Enter a task title.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          accountId: accountId || null,
          taskType,
          title: title.trim(),
          dueAt: new Date(dueAt).toISOString(),
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(json?.error?.message ?? "Failed to create task.");
        return;
      }
      setTitle("");
      await refresh();
    } catch {
      setError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(id: string, status: "completed" | "cancelled") {
    await fetch(`/api/v1/tasks/${id}/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ status }),
    });
    await refresh();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Create Task</h2>
        </div>
        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-4 md:items-end">
          <div className="md:col-span-2">
            <label htmlFor="task-title" className="block text-xs font-medium text-slate-700">
              Title
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Follow up after demo"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="task-type" className="block text-xs font-medium text-slate-700">
              Type
            </label>
            <select
              id="task-type"
              value={taskType}
              onChange={(e) => setTaskType(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="follow_up">Follow-up</option>
              <option value="callback">Callback</option>
              <option value="reminder">Reminder</option>
              <option value="demo_prep">Demo prep</option>
              <option value="renewal">Renewal</option>
              <option value="expansion">Expansion</option>
            </select>
          </div>
          <div>
            <label htmlFor="task-due" className="block text-xs font-medium text-slate-700">
              Due (UTC/Local)
            </label>
            <input
              id="task-due"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="task-account" className="block text-xs font-medium text-slate-700">
              Account
            </label>
            <select
              id="task-account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">(None)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? "Adding..." : "Add Task"}
          </button>
        </form>
        {error ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Tasks Queue ({tasks.length})
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600">
              <input
                type="checkbox"
                checked={autoPoll}
                onChange={(e) => setAutoPoll(e.target.checked)}
              />
              Auto-poll (15s)
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              <input
                type="checkbox"
                checked={bypassHours}
                onChange={(e) => setBypassHours(e.target.checked)}
              />
              Override IST hours
            </label>
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleProcessDue()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{processing ? "Processing..." : "Process due tasks"}</span>
            </button>
          </div>
        </div>
        {processNotice ? (
          <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            {processNotice}
          </div>
        ) : null}
        {tasks.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No tasks queued yet. Create one above or book a demo to generate reminders.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Task</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Due (IST)</th>
                  <th className="px-3 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      {t.accountId && t.accountName ? (
                        <Link
                          href={`/accounts/${t.accountId}`}
                          className="text-[11px] text-blue-700 hover:underline"
                        >
                          {t.accountName}
                        </Link>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-slate-600">
                      {t.taskType.replaceAll("_", " ")}
                    </td>
                    <td className="px-3 py-2.5 capitalize">{t.status}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(t.dueAt))}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {t.status === "pending" || t.status === "queued" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void setStatus(t.id, "completed")}
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Done
                          </button>
                          <button
                            type="button"
                            onClick={() => void setStatus(t.id, "cancelled")}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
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
