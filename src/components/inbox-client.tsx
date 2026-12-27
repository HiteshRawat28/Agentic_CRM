"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mail, MessageCircle, MessagesSquare, Plus, Search } from "lucide-react";

export interface InboxConversationRow {
  id: string;
  accountId: string | null;
  accountName: string | null;
  channel: string;
  status: string;
  subject: string | null;
  participantName: string | null;
  participantAddress: string | null;
  lastMessageAt: string;
  escalationReason: string | null;
  messageCount: number;
  pendingApprovalCount: number;
  isMock: boolean;
}

const STATUS_BADGE: Record<string, string> = {
  open: "bg-emerald-100 text-emerald-800",
  pending_approval: "bg-violet-100 text-violet-800",
  escalated: "bg-rose-100 text-rose-800",
  opted_out: "bg-amber-100 text-amber-900",
  closed: "bg-slate-100 text-slate-700",
};

export function InboxClient({
  initialRows,
  accounts,
  csrfToken,
}: {
  initialRows: InboxConversationRow[];
  accounts: Array<{ id: string; displayName: string }>;
  csrfToken: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [channelFilter, setChannelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const [newChannel, setNewChannel] = useState<"email" | "whatsapp" | "web_chat">("email");
  const [newAccountId, setNewAccountId] = useState(accounts[0]?.id ?? "");
  const [newName, setNewName] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function applyFilters(nextChannel = channelFilter, nextStatus = statusFilter, nextQ = q) {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (nextChannel) sp.set("channel", nextChannel);
      if (nextStatus) sp.set("status", nextStatus);
      if (nextQ.trim()) sp.set("q", nextQ.trim());
      const res = await fetch(`/api/v1/conversations?${sp.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { conversations: InboxConversationRow[] };
        };
        if (json.data) setRows(json.data.conversations);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (newName.trim().length < 2) {
      setError("Enter a contact/participant name.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          accountId: newAccountId || null,
          channel: newChannel,
          participantName: newName.trim(),
          participantAddress: newAddress.trim() || null,
          subject: newSubject.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { id: string };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.id) {
        setError(json?.error?.message ?? "Failed to create conversation.");
        return;
      }
      router.push(`/inbox/${json.data.id}`);
    } catch {
      setError("Network error.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
        MOCK CHANNELS ONLY — Email and WhatsApp are simulated adapters. No real emails or WhatsApp messages are sent.
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Start Conversation</h2>
        </div>
        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-5 md:items-end">
          <div>
            <label htmlFor="conv-ch" className="block text-xs font-medium text-slate-700">
              Channel
            </label>
            <select
              id="conv-ch"
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value as "email" | "whatsapp" | "web_chat")}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="email">Mock Email</option>
              <option value="whatsapp">Mock WhatsApp</option>
              <option value="web_chat">Web Chat (public link)</option>
            </select>
          </div>
          <div>
            <label htmlFor="conv-acc" className="block text-xs font-medium text-slate-700">
              Account
            </label>
            <select
              id="conv-acc"
              value={newAccountId}
              onChange={(e) => setNewAccountId(e.target.value)}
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
          <div>
            <label htmlFor="conv-name" className="block text-xs font-medium text-slate-700">
              Participant Name
            </label>
            <input
              id="conv-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ravi Sharma"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="conv-addr" className="block text-xs font-medium text-slate-700">
              Email / +E.164 Phone
            </label>
            <input
              id="conv-addr"
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder={newChannel === "whatsapp" ? "+919876543210" : "ravi@example.com"}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {creating ? "Creating..." : "Create"}
          </button>
          <div className="md:col-span-5">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Optional subject (e.g. Furnace PdM inquiry)"
              className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
            />
          </div>
        </form>
        {error ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void applyFilters();
              }}
              placeholder="Search subject, contact, account, or message..."
              className="block w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900"
            />
          </div>
          <select
            value={channelFilter}
            onChange={(e) => {
              setChannelFilter(e.target.value);
              void applyFilters(e.target.value, statusFilter, q);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">All channels</option>
            <option value="email">Mock Email</option>
            <option value="whatsapp">Mock WhatsApp</option>
            <option value="web_chat">Web Chat</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void applyFilters(channelFilter, e.target.value, q);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="pending_approval">Pending approval</option>
            <option value="escalated">Escalated</option>
            <option value="opted_out">Opted out</option>
            <option value="closed">Closed</option>
          </select>
          <button
            type="button"
            onClick={() => void applyFilters()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {loading ? "..." : "Filter"}
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
            No conversations match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Participant / Subject</th>
                  <th className="px-3 py-2 font-medium">Channel</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Msgs</th>
                  <th className="px-3 py-2 font-medium">Updated (IST)</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">
                        {r.participantName ?? "Customer"}
                        {r.subject ? ` — ${r.subject}` : ""}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.accountName ?? "No account"}
                        {r.pendingApprovalCount > 0 ? (
                          <span className="ml-2 font-medium text-violet-700">
                            {r.pendingApprovalCount} pending approval
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1 capitalize text-slate-700">
                        {r.channel === "email" ? (
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : r.channel === "whatsapp" ? (
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {r.channel === "web_chat" ? "Web Chat" : `Mock ${r.channel}`}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                          STATUS_BADGE[r.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {r.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{r.messageCount}</td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "short",
                        timeStyle: "short",
                      }).format(new Date(r.lastMessageAt))}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={`/inbox/${r.id}`}
                        className="font-medium text-blue-700 hover:underline"
                      >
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
