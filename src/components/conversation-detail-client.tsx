"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Check,
  Link2,
  Send,
  Sparkles,
  X,
} from "lucide-react";

interface ConversationDetailData {
  conversation: {
    id: string;
    channel: string;
    status: string;
    subject: string | null;
    participantName: string | null;
    participantAddress: string | null;
    aiSummary: string | null;
    aiObjections: string[];
    aiDraftReply: string | null;
    aiProviderUsed: string | null;
    escalationReason: string | null;
    whatsappWindowOpen: boolean | null;
    hasPublicToken: boolean;
  };
  messages: Array<{
    id: string;
    direction: string;
    channel: string;
    messageKind: string;
    senderName: string | null;
    body: string;
    approvalStatus: string;
    deliveryStatus: string;
    provider: string;
    createdAt: string;
  }>;
}

export function ConversationDetailClient({
  detail,
  csrfToken,
  llmMode,
}: {
  detail: ConversationDetailData;
  csrfToken: string;
  llmMode: string;
}) {
  const router = useRouter();
  const conv = detail.conversation;

  const [replyBody, setReplyBody] = useState(conv.aiDraftReply ?? "");
  const [replyKind, setReplyKind] = useState<"reply" | "note">("reply");
  const [msgKind, setMsgKind] = useState<"free_form" | "template">("free_form");
  const [bypassHours, setBypassHours] = useState(false);

  const [inboundBody, setInboundBody] = useState("");
  const [inboundKey, setInboundKey] = useState("");
  const [chatLink, setChatLink] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/conversations/${conv.id}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          kind: replyKind,
          messageKind: msgKind,
          body: replyBody.trim(),
          bypassBusinessHours: bypassHours,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { policyBlocked?: boolean; message?: { deliveryStatus?: string } };
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Reply blocked.");
        return;
      }
      setReplyBody("");
      setNotice(
        replyKind === "note"
          ? "Internal note added."
          : json?.data?.policyBlocked
            ? "Copilot mode: saved as draft awaiting approval (nothing sent)."
            : `Message recorded (${json?.data?.message?.deliveryStatus ?? "mock_sent"}).`,
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleInbound(e: React.FormEvent) {
    e.preventDefault();
    if (!inboundBody.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/conversations/${conv.id}/inbound`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          body: inboundBody.trim(),
          idempotencyKey: inboundKey.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { duplicate?: boolean; optedOut?: boolean; escalated?: boolean };
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to ingest inbound message.");
        return;
      }
      setInboundBody("");
      setNotice(
        json?.data?.duplicate
          ? "Duplicate inbound event ignored (idempotency key already stored)."
          : json?.data?.optedOut
            ? "Inbound saved — opt-out detected and recorded!"
            : json?.data?.escalated
              ? "Inbound saved — unsupported product question escalated!"
              : "Mock inbound message saved.",
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDraft() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/conversations/${conv.id}/draft`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { draftReply?: string; providerUsed?: string };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        setError(json?.error?.message ?? "AI draft failed.");
        return;
      }
      if (json.data.draftReply) setReplyBody(json.data.draftReply);
      setNotice(`Generated AI summary, objections, and draft (${json.data.providerUsed}).`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(msgId: string, decision: "approve" | "reject") {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/v1/conversations/${conv.id}/messages/${msgId}/review`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({ decision, bypassBusinessHours: bypassHours }),
        },
      );
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Review failed.");
        return;
      }
      setNotice(
        decision === "approve"
          ? "Draft approved and sent via mock adapter."
          : "Draft rejected and blocked.",
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateChatLink() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/conversations/${conv.id}/chat-link`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { path: string };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.path) {
        setError(json?.error?.message ?? "Failed to create chat link.");
        return;
      }
      setChatLink(`${window.location.origin}${json.data.path}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Messages</h2>
              {conv.channel === "whatsapp" ? (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    conv.whatsappWindowOpen
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  24h WhatsApp window: {conv.whatsappWindowOpen ? "OPEN" : "CLOSED (template only)"}
                </span>
              ) : null}
            </div>

            {detail.messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No messages yet. Simulate an inbound customer message or compose a reply below.
              </p>
            ) : (
              <div className="space-y-3">
                {detail.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg border p-3 text-xs ${
                      m.direction === "internal"
                        ? "border-amber-200 bg-amber-50"
                        : m.direction === "inbound"
                          ? "border-slate-200 bg-slate-100"
                          : "border-blue-200 bg-blue-50"
                    }`}
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {m.senderName ?? m.direction} ·{" "}
                        <span className="uppercase">{m.provider}</span>
                      </span>
                      <span>
                        {m.deliveryStatus}
                        {m.approvalStatus === "pending_approval" ? " · PENDING APPROVAL" : ""}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-slate-900">{m.body}</p>
                    {m.approvalStatus === "pending_approval" ? (
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReview(m.id, "approve")}
                          className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Approve &amp; Mock Send
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReview(m.id, "reject")}
                          className="inline-flex items-center gap-1 rounded border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Compose Reply or Internal Note
            </h2>
            <form onSubmit={handleSend} className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <select
                  value={replyKind}
                  onChange={(e) => setReplyKind(e.target.value as "reply" | "note")}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1"
                >
                  <option value="reply">Outbound Reply (Mock)</option>
                  <option value="note">Internal Note</option>
                </select>
                {replyKind === "reply" && conv.channel === "whatsapp" ? (
                  <select
                    value={msgKind}
                    onChange={(e) => setMsgKind(e.target.value as "free_form" | "template")}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1"
                  >
                    <option value="free_form">Free-form (24h window required)</option>
                    <option value="template">Approved Template</option>
                  </select>
                ) : null}
                {replyKind === "reply" ? (
                  <label className="flex items-center gap-1.5 text-slate-600">
                    <input
                      type="checkbox"
                      checked={bypassHours}
                      onChange={(e) => setBypassHours(e.target.checked)}
                    />
                    Override IST hours (demo test)
                  </label>
                ) : null}
              </div>
              <textarea
                rows={3}
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder={replyKind === "note" ? "Private note for your team..." : "Write a reply (checked by shared policy engine)..."}
                className="block w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900"
              />
              <button
                type="submit"
                disabled={busy || !replyBody.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{replyKind === "note" ? "Save Note" : "Send (Mock)"}</span>
              </button>
            </form>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs text-xs">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>AI Summary &amp; Draft</span>
              </div>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-700">
                {conv.aiProviderUsed ?? llmMode}
              </span>
            </div>
            <p className="text-slate-700">
              {conv.aiSummary ?? "No summary generated yet."}
            </p>
            {conv.aiObjections.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {conv.aiObjections.map((o) => (
                  <span key={o} className="rounded bg-amber-100 px-2 py-0.5 text-[10px] text-amber-900">
                    {o}
                  </span>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDraft()}
              className="mt-3 w-full rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-60"
            >
              Generate AI Summary &amp; Draft
            </button>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs text-xs">
            <h3 className="mb-2 font-semibold text-slate-900">Public Web Chat Link</h3>
            <p className="text-slate-600">
              Generates an unguessable 72h token exposing only this chat (no other CRM data).
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateChatLink()}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{conv.hasPublicToken ? "Rotate Public Link" : "Create Public Link"}</span>
            </button>
            {chatLink ? (
              <div className="mt-2 break-all rounded bg-slate-100 p-2 font-mono text-[10px] text-slate-800">
                <a href={chatLink} target="_blank" rel="noreferrer" className="text-blue-700 underline">
                  {chatLink}
                </a>
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs text-xs">
            <h3 className="mb-2 font-semibold text-slate-900">
              Simulate Inbound Customer Event
            </h3>
            <form onSubmit={handleInbound} className="space-y-2">
              <textarea
                rows={2}
                value={inboundBody}
                onChange={(e) => setInboundBody(e.target.value)}
                placeholder="e.g. What is the price for 4 furnaces? OR Stop messaging me"
                className="block w-full rounded border border-slate-300 p-2 text-xs text-slate-900"
              />
              <input
                type="text"
                value={inboundKey}
                onChange={(e) => setInboundKey(e.target.value)}
                placeholder="Optional idempotencyKey (repeat to test dedup)"
                className="block w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
              />
              <button
                type="submit"
                disabled={busy || !inboundBody.trim()}
                className="w-full rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Ingest Inbound (Mock)
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
