import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ConversationDetailClient } from "@/components/conversation-detail-client";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { getConversationLlmMode } from "@/server/modules/conversations/ai";
import { getConversationDetail } from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const convId = parseCampaignId(id);
  if (!convId) notFound();

  const detail = await getConversationDetail(getDb(), convId);
  if (!detail) notFound();

  const c = detail.conversation;

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/inbox"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Inbox</span>
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {c.participantName ?? "Customer"}
            {c.subject ? ` — ${c.subject}` : ""}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {c.accountName ? (
              <Link href={`/accounts/${c.accountId}`} className="text-blue-700 hover:underline">
                {c.accountName}
              </Link>
            ) : (
              "No linked account"
            )}{" "}
            · {c.channel === "web_chat" ? "Web Chat" : `Mock ${c.channel}`}
            {c.participantAddress ? ` · ${c.participantAddress}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-800">
          {c.status.replaceAll("_", " ")}
        </span>
      </header>

      {c.escalationReason ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Escalated: {c.escalationReason}</span>
        </div>
      ) : null}

      <ConversationDetailClient
        detail={detail}
        csrfToken={session.csrfToken}
        llmMode={getConversationLlmMode()}
      />
    </div>
  );
}
