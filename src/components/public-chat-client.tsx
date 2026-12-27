"use client";

import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";

interface PublicMsg {
  from: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export function PublicChatClient({
  token,
  initialGreeting,
  initialMessages,
}: {
  token: string;
  initialGreeting: string;
  initialMessages: PublicMsg[];
}) {
  const [messages, setMessages] = useState<PublicMsg[]>(initialMessages);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/public/chat/${token}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: { messages: PublicMsg[] } };
      if (json.data) setMessages(json.data.messages);
    } catch {
      // Ignore transient poll errors.
    }
  }, [token]);

  useEffect(() => {
    const id = setInterval(() => void poll(), 5000);
    return () => clearInterval(id);
  }, [poll]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/public/chat/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not send message.");
        return;
      }
      setBody("");
      await poll();
    } catch {
      setError("Network error.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col bg-slate-50 px-4 py-8">
      <header className="rounded-t-xl border border-b-0 border-slate-200 bg-slate-900 px-5 py-4 text-white">
        <div className="text-xs font-semibold uppercase tracking-wider text-blue-300">
          OSWAR Teck
        </div>
        <h1 className="text-base font-semibold">
          Chat with OSWAR Teck ({initialGreeting})
        </h1>
        <p className="mt-0.5 text-[11px] text-slate-300">
          Demo web chat — private link exposes only this conversation.
        </p>
      </header>

      <div className="flex-1 space-y-3 border-x border-slate-200 bg-white p-5">
        {messages.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">
            Send a message below to start chatting with our team.
          </p>
        ) : (
          messages.map((m, idx) => (
            <div
              key={`${m.createdAt}-${idx}`}
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
                m.from === "you"
                  ? "ml-auto bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-900"
              }`}
            >
              <div className={`mb-0.5 text-[10px] font-semibold ${m.from === "you" ? "text-blue-100" : "text-slate-500"}`}>
                {m.senderName}
              </div>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="rounded-b-xl border border-t-0 border-slate-200 bg-slate-50 p-4"
      >
        {error ? (
          <p role="alert" className="mb-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        ) : null}
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type your message (max 2000 chars)..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </div>
      </form>
    </div>
  );
}
