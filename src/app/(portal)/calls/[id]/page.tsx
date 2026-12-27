import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Info, ShieldAlert, Sparkles } from "lucide-react";
import { getDb } from "@/db";
import { getCurrentSession } from "@/lib/auth-session";
import { parseCampaignId } from "@/lib/campaigns-api";
import { PHONE_TRANSCRIPT_UPGRADE_MESSAGE } from "@/server/modules/calls/config";
import { getCallDetail } from "@/server/modules/calls/service";

export const dynamic = "force-dynamic";

export default async function CallDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const callId = parseCampaignId(id);
  if (!callId) notFound();

  const detail = await getCallDetail(getDb(), callId);
  if (!detail) notFound();

  const { call, insights, transcript, transcriptAvailable, transcriptNotice } =
    detail;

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

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {call.contactName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {call.accountName} ({call.accountIndustry}) ·{" "}
            <span className="capitalize">{call.channel}</span> call ·{" "}
            <code>{call.provider}</code>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-slate-100 px-3 py-1 font-medium capitalize text-slate-800">
            {call.status.replaceAll("_", " ")}
          </span>
          <span className="rounded-full bg-blue-50 px-3 py-1 font-medium capitalize text-blue-800">
            {call.channel === "browser" ? "Browser Demo" : "Phone Call"}
          </span>
        </div>
      </header>

      {call.channel === "browser" ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>DEMO: NO PHONE CALL PLACED — no audio is stored.</span>
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Started</div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            {new Date(call.startedAt).toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Ended</div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            {call.endedAt ? new Date(call.endedAt).toLocaleString() : "Active"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Saved Insights</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            {insights.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">End Reason</div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            {call.endedReason ?? "—"}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900">Call Summary</h2>
        <p className="mt-2 text-sm text-slate-700">
          {call.summary ?? "No summary recorded yet."}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Transcript
          </h2>
          {!transcriptAvailable ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-6 text-sm text-blue-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              <span>
                {transcriptNotice ?? PHONE_TRANSCRIPT_UPGRADE_MESSAGE}
              </span>
            </div>
          ) : transcript.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
              No transcript turns were saved for this call.
            </div>
          ) : (
            <div className="space-y-3">
              {transcript.map((line) => (
                <div
                  key={line.id}
                  className={`rounded-lg px-3.5 py-2.5 text-sm ${
                    line.speaker === "assistant"
                      ? "bg-blue-50 text-slate-900"
                      : "bg-slate-100 text-slate-900"
                  }`}
                >
                  <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {line.speaker === "assistant"
                      ? "Asha (OSWAR Teck AI)"
                      : line.speaker === "system"
                        ? "System"
                        : call.contactName}
                  </div>
                  <p className="whitespace-pre-wrap">{line.text}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">
              Saved Insights
            </h2>
          </div>
          {insights.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
              No insights saved during this call.
            </div>
          ) : (
            <ul className="space-y-2 text-xs">
              {insights.map((ins) => (
                <li
                  key={ins.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                    {ins.category.replaceAll("_", " ")}
                  </div>
                  <p className="mt-1 text-slate-800">{ins.note}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
