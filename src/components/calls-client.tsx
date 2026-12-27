"use client";

import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Ban,
  CheckCircle2,
  ExternalLink,
  Mic,
  PhoneCall,
  PhoneOff,
  Radio,
  Settings,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  INPUT_SAMPLE_RATE,
  PcmAudioPlayer,
  startMicCapture,
  type MicCaptureHandle,
} from "@/lib/voice-audio";
import type {
  CallOptOutRow,
  CallSummaryRow,
} from "@/server/modules/calls/service";

export interface CallAccountOption {
  id: string;
  displayName: string;
  industry: string;
}

interface TranscriptLine {
  id: string;
  speaker: "user" | "assistant";
  text: string;
  finalized: boolean;
}

interface ToolEvent {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result?: Record<string, unknown>;
  persisted: boolean;
  at: string;
}

type CallState = "idle" | "connecting" | "active" | "ending" | "ended" | "error";

const STATUS_BADGE: Record<CallSummaryRow["status"], string> = {
  active: "bg-blue-100 text-blue-800",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
  opted_out: "bg-amber-100 text-amber-900",
  transfer_requested: "bg-violet-100 text-violet-800",
};

const STATUS_LABEL: Record<CallSummaryRow["status"], string> = {
  active: "Active",
  completed: "Completed",
  failed: "Failed",
  opted_out: "Opted Out",
  transfer_requested: "Transfer Req. (Sim.)",
};

export function CallsClient({
  accounts,
  initialCalls,
  initialOptOuts,
  csrfToken,
  geminiConfigured,
  isDefaultPrompt,
}: {
  accounts: CallAccountOption[];
  initialCalls: CallSummaryRow[];
  initialOptOuts: CallOptOutRow[];
  csrfToken: string;
  geminiConfigured: boolean;
  isDefaultPrompt: boolean;
}) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [contactName, setContactName] = useState("Ravi Sharma (Fictional)");
  const [callState, setCallState] = useState<CallState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>("Ready to start demo");
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [toolEvents, setToolEvents] = useState<ToolEvent[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [calls, setCalls] = useState<CallSummaryRow[]>(initialCalls);
  const [optOuts, setOptOuts] = useState<CallOptOutRow[]>(initialOptOuts);

  const sessionRef = useRef<{
    close(): void;
    sendRealtimeInput(params: { audio: { data: string; mimeType: string } }): void;
    sendClientContent(params: {
      turns: Array<{ role: string; parts: Array<{ text: string }> }>;
      turnComplete: boolean;
    }): void;
    sendToolResponse(params: {
      functionResponses: Array<{
        id?: string;
        name: string;
        response: Record<string, unknown>;
      }>;
    }): void;
  } | null>(null);
  const micRef = useRef<MicCaptureHandle | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Refs avoid stale closures inside Live WebSocket callbacks & cleanup.
  const activeCallIdRef = useRef<string | null>(null);
  const completedCallIdRef = useRef<string | null>(null);
  const transcriptRef = useRef<TranscriptLine[]>([]);
  const summaryRef = useRef<string | null>(null);
  const endedReasonRef = useRef<string | null>(null);

  const refreshHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/calls", { cache: "no-store" });
      if (!res.ok) return;
      const body = (await res.json()) as {
        data?: { calls: CallSummaryRow[]; optOuts: CallOptOutRow[] };
      };
      if (body.data) {
        setCalls(body.data.calls);
        setOptOuts(body.data.optOuts);
      }
    } catch {
      // Ignore background refresh failures.
    }
  }, []);

  const persistCompletion = useCallback(
    async (
      callId: string,
      status: "completed" | "failed",
      endedReason: string,
    ) => {
      if (completedCallIdRef.current === callId) return;
      completedCallIdRef.current = callId;

      const payloadTranscript = transcriptRef.current
        .map((line) => ({
          speaker: line.speaker,
          text: line.text.trim(),
        }))
        .filter((line) => line.text.length > 0)
        .map((line, idx) => ({
          speaker: line.speaker,
          text: line.text,
          sequence: idx,
        }));

      const finalSummary =
        summaryRef.current?.trim() ||
        (payloadTranscript.length > 0
          ? `Browser demo ended (${endedReason}) with ${payloadTranscript.length} transcript turns.`
          : null);

      try {
        const res = await fetch(`/api/v1/calls/${callId}/complete`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            transcript: payloadTranscript,
            summary: finalSummary,
            endedReason: endedReasonRef.current ?? endedReason,
            status,
          }),
        });
        if (res.ok) {
          setSaveNotice("Call transcript, insights, and summary saved to Postgres.");
        } else {
          setSaveNotice("Warning: could not confirm call save to Postgres.");
        }
      } catch {
        setSaveNotice("Warning: network error while saving call summary.");
      } finally {
        await refreshHistory();
      }
    },
    [csrfToken, refreshHistory],
  );

  const appendTranscript = useCallback(
    (speaker: "user" | "assistant", chunk: string) => {
      if (!chunk) return;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        const next =
          last && last.speaker === speaker && !last.finalized
            ? [
                ...prev.slice(0, -1),
                { ...last, text: `${last.text}${chunk}` },
              ]
            : [
                ...prev,
                {
                  id: `${speaker}-${Date.now()}-${prev.length}`,
                  speaker,
                  text: chunk,
                  finalized: false,
                },
              ];
        transcriptRef.current = next;
        return next;
      });
    },
    [],
  );

  const finalizeTurns = useCallback(() => {
    setTranscript((prev) => {
      const next = prev.map((line) =>
        line.finalized ? line : { ...line, finalized: true },
      );
      transcriptRef.current = next;
      return next;
    });
  }, []);

  const persistToolCall = useCallback(
    async (
      callId: string | null,
      name: string,
      args: Record<string, unknown>,
    ): Promise<Record<string, unknown>> => {
      if (!callId) {
        return { ok: false, error: "No active call record" };
      }

      let body: Record<string, unknown>;
      if (name === "saveInsight") {
        body = {
          toolName: "saveInsight",
          args: {
            category: typeof args.category === "string" ? args.category : "other",
            note: typeof args.note === "string" ? args.note : "",
          },
        };
      } else if (name === "requestTransfer") {
        body = {
          toolName: "requestTransfer",
          args: {
            reason:
              typeof args.reason === "string"
                ? args.reason
                : "Caller requested a human colleague",
          },
        };
      } else if (name === "recordOptOut") {
        body = {
          toolName: "recordOptOut",
          args: {
            reason:
              typeof args.reason === "string"
                ? args.reason
                : "Caller asked not to be called again",
          },
        };
      } else if (name === "endCall") {
        body = {
          toolName: "endCall",
          args: {
            reason:
              typeof args.reason === "string" ? args.reason : "Call completed",
            summary:
              typeof args.summary === "string"
                ? args.summary
                : "Call ended by AI assistant.",
          },
        };
      } else {
        return { ok: false, error: `Unknown tool: ${name}` };
      }

      try {
        const res = await fetch(`/api/v1/calls/${callId}/tools`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify(body),
        });
        const json = (await res.json().catch(() => null)) as {
          data?: Record<string, unknown>;
          error?: { message?: string };
        } | null;

        if (!res.ok || !json?.data) {
          return {
            ok: false,
            error: json?.error?.message ?? "Failed to persist tool call",
          };
        }
        return json.data;
      } catch {
        return { ok: false, error: "Network error persisting tool call" };
      }
    },
    [csrfToken],
  );

  const cleanupCall = useCallback(
    async (
      nextState: CallState,
      text: string,
      options?: { save?: boolean; status?: "completed" | "failed" },
    ) => {
      if (endTimerRef.current) {
        clearTimeout(endTimerRef.current);
        endTimerRef.current = null;
      }
      const mic = micRef.current;
      micRef.current = null;
      if (mic) {
        await mic.stop().catch(() => {});
      }
      const session = sessionRef.current;
      sessionRef.current = null;
      if (session) {
        try {
          session.close();
        } catch {
          // Ignore close errors.
        }
      }
      const player = playerRef.current;
      playerRef.current = null;
      if (player) {
        await player.close().catch(() => {});
      }
      finalizeTurns();
      setCallState(nextState);
      setStatusText(text);

      const currentCallId = activeCallIdRef.current;
      if (options?.save && currentCallId) {
        await persistCompletion(
          currentCallId,
          options.status ?? (nextState === "error" ? "failed" : "completed"),
          text,
        );
      }
    },
    [finalizeTurns, persistCompletion],
  );

  useEffect(() => {
    return () => {
      void cleanupCall("idle", "Ready", { save: false });
    };
  }, [cleanupCall]);

  async function handleStartCall() {
    if (!accountId) {
      setError("Pick an existing account first.");
      return;
    }
    if (contactName.trim().length < 2) {
      setError("Enter a fictional contact name (at least 2 characters).");
      return;
    }

    setError(null);
    setSaveNotice(null);
    setSummary(null);
    setTranscript([]);
    setToolEvents([]);
    transcriptRef.current = [];
    summaryRef.current = null;
    endedReasonRef.current = null;
    activeCallIdRef.current = null;
    completedCallIdRef.current = null;
    setActiveCallId(null);

    setCallState("connecting");
    setStatusText("Checking opt-out status and minting locked token...");

    try {
      const tokenRes = await fetch("/api/v1/calls/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          accountId,
          contactName: contactName.trim(),
        }),
      });

      const tokenBody = (await tokenRes.json().catch(() => null)) as {
        data?: {
          token: string;
          callId: string;
          model: string;
          apiVersion: string;
        };
        error?: { message?: string };
      } | null;

      if (!tokenRes.ok || !tokenBody?.data?.token || !tokenBody.data.callId) {
        setError(
          tokenBody?.error?.message ?? "Could not obtain Gemini Live token.",
        );
        setCallState("error");
        setStatusText(
          tokenRes.status === 409 ? "Blocked: opted out" : "Token request failed",
        );
        return;
      }

      const callId = tokenBody.data.callId;
      activeCallIdRef.current = callId;
      setActiveCallId(callId);
      void refreshHistory();

      setStatusText("Requesting microphone access...");
      const player = new PcmAudioPlayer();
      playerRef.current = player;

      const ai = new GoogleGenAI({
        apiKey: tokenBody.data.token,
        httpOptions: { apiVersion: tokenBody.data.apiVersion },
      });

      setStatusText("Connecting browser directly to Gemini Live...");

      const liveSession = await ai.live.connect({
        model: tokenBody.data.model,
        config: {
          responseModalities: [Modality.AUDIO],
        },
        callbacks: {
          onopen: () => {
            setCallState("active");
            setStatusText("Connected (browser-to-Google Live audio)");
          },
          onmessage: (message: LiveServerMessage) => {
            const sc = message.serverContent;
            if (sc?.interrupted) {
              playerRef.current?.interrupt();
            }

            if (sc?.inputTranscription?.text) {
              appendTranscript("user", sc.inputTranscription.text);
            }

            // gemini-3.8-live can emit multiple parts in a single server event.
            if (sc?.modelTurn?.parts) {
              for (const part of sc.modelTurn.parts) {
                if (
                  part.inlineData?.data &&
                  part.inlineData.mimeType?.startsWith("audio/")
                ) {
                  playerRef.current?.enqueue(part.inlineData.data);
                }
              }
            }

            if (sc?.outputTranscription?.text) {
              appendTranscript("assistant", sc.outputTranscription.text);
            }

            if (sc?.turnComplete) {
              finalizeTurns();
            }

            const callsList = message.toolCall?.functionCalls;
            if (callsList && callsList.length > 0) {
              void (async () => {
                const responses: Array<{
                  id?: string;
                  name: string;
                  response: Record<string, unknown>;
                }> = [];

                let shouldEndAfterResponse = false;

                for (const fc of callsList) {
                  const name = fc.name ?? "unknown";
                  const args = (fc.args ?? {}) as Record<string, unknown>;

                  const result = await persistToolCall(
                    activeCallIdRef.current,
                    name,
                    args,
                  );

                  setToolEvents((prev) => [
                    {
                      id: `${fc.id ?? name}-${Date.now()}-${prev.length}`,
                      name,
                      args,
                      result,
                      persisted: result.ok === true,
                      at: new Date().toLocaleTimeString(),
                    },
                    ...prev,
                  ]);

                  if (name === "endCall") {
                    const callSummary =
                      typeof args.summary === "string"
                        ? args.summary
                        : typeof args.reason === "string"
                          ? args.reason
                          : "Call ended by AI assistant.";
                    const callReason =
                      typeof args.reason === "string"
                        ? args.reason
                        : "Call ended by AI assistant";
                    summaryRef.current = callSummary;
                    endedReasonRef.current = callReason;
                    setSummary(callSummary);
                    shouldEndAfterResponse = true;
                  }

                  responses.push({
                    id: fc.id,
                    name,
                    response: result,
                  });
                }

                sessionRef.current?.sendToolResponse({
                  functionResponses: responses,
                });

                if (shouldEndAfterResponse) {
                  setCallState("ending");
                  setStatusText("Asha requested endCall — saving & closing...");
                  endTimerRef.current = setTimeout(() => {
                    void cleanupCall("ended", "Call ended by Asha", {
                      save: true,
                      status: "completed",
                    });
                  }, 1800);
                }
              })();
            }
          },
          onerror: (event: ErrorEvent) => {
            setError(event?.message || "Gemini Live WebSocket error.");
            void cleanupCall("error", "Connection error", {
              save: true,
              status: "failed",
            });
          },
          onclose: (event: CloseEvent) => {
            if (sessionRef.current) {
              const reason = event?.reason
                ? `Closed (${event.code}): ${event.reason}`
                : "Disconnected";
              void cleanupCall("ended", reason, {
                save: true,
                status: "completed",
              });
            }
          },
        },
      });

      sessionRef.current = liveSession as unknown as typeof sessionRef.current;

      const mic = await startMicCapture((base64Pcm) => {
        sessionRef.current?.sendRealtimeInput({
          audio: {
            data: base64Pcm,
            mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
          },
        });
      });
      micRef.current = mic;

      // Prompt Asha to deliver her short opening immediately.
      sessionRef.current?.sendClientContent({
        turns: [
          {
            role: "user",
            parts: [
              {
                text: "The demo call just connected. Please give your short opening introduction now.",
              },
            ],
          },
        ],
        turnComplete: true,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to start microphone or Gemini Live session.";
      setError(msg);
      await cleanupCall("error", "Failed to start call", {
        save: Boolean(activeCallIdRef.current),
        status: "failed",
      });
    }
  }

  async function handleEndCall() {
    await cleanupCall("ended", "Call ended by user", {
      save: true,
      status: "completed",
    });
  }

  const isRunning =
    callState === "connecting" ||
    callState === "active" ||
    callState === "ending";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        <div className="flex items-center gap-2" role="alert">
          <ShieldAlert
            className="h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <span>
            DEMO: NO PHONE CALL PLACED — browser-to-Google Gemini Live audio
            only. No audio is stored.
          </span>
        </div>
        <Link
          href="/calls/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium text-amber-950 hover:bg-amber-100"
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Prompt Settings ({isDefaultPrompt ? "Default Asha" : "Custom"})
          </span>
        </Link>
      </div>

      {!geminiConfigured ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <strong>GEMINI_API_KEY is not configured on the server.</strong> Add{" "}
          <code>GEMINI_API_KEY</code> in Vercel Project Settings → Environment
          Variables and redeploy to start a live voice exchange.
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="grid gap-4 md:grid-cols-3 md:items-end">
          <div>
            <label
              htmlFor="call-account"
              className="block text-xs font-medium text-slate-700"
            >
              Existing Account
            </label>
            <select
              id="call-account"
              disabled={isRunning}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
            >
              {accounts.length === 0 ? (
                <option value="">No accounts yet — run a campaign first</option>
              ) : (
                accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.displayName} ({acc.industry})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="call-contact-name"
              className="block text-xs font-medium text-slate-700"
            >
              Fictional Contact Name
            </label>
            <input
              id="call-contact-name"
              type="text"
              disabled={isRunning}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Ravi Sharma (Fictional)"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            {!isRunning ? (
              <button
                type="button"
                disabled={!geminiConfigured || accounts.length === 0}
                onClick={() => void handleStartCall()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Start Demo Call</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleEndCall()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800"
              >
                <PhoneOff className="h-4 w-4" aria-hidden="true" />
                <span>End Call</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            {callState === "active" ? (
              <Mic className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Radio className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>
              Status: <strong className="text-slate-900">{statusText}</strong>
            </span>
            {activeCallId ? (
              <Link
                href={`/calls/${activeCallId}`}
                className="ml-2 inline-flex items-center gap-1 text-blue-700 hover:underline"
              >
                <span>Open record</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
          <span>
            Model: <code>gemini-3.8-live</code> · Shared Asha prompt locked in
            ephemeral token
          </span>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        ) : null}

        {saveNotice ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{saveNotice}</span>
          </div>
        ) : null}
      </section>

      {summary ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Call Summary (from endCall tool)
          </div>
          <p className="mt-1">{summary}</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Live Browser Transcript
          </h2>
          {transcript.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
              Click <strong>Start Demo Call</strong> and speak into your
              microphone. Input and output audio transcriptions appear here in
              real time and are saved to Postgres when the call ends.
            </div>
          ) : (
            <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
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
                      : contactName || "Contact"}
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
              Saved Tool Events
            </h2>
          </div>
          {toolEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
              Tool calls (<code>saveInsight</code>,{" "}
              <code>requestTransfer</code>, <code>recordOptOut</code>,{" "}
              <code>endCall</code>) are persisted to Postgres in real time.
            </div>
          ) : (
            <ul className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {toolEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <code>{ev.name}</code>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        ev.persisted
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {ev.persisted ? "Saved" : "Error"}
                    </span>
                  </div>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-[11px] text-slate-700">
                    {JSON.stringify(ev.args, null, 2)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Call History
          </h2>
          {calls.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500">
              No calls recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Contact / Account</th>
                    <th className="px-3 py-2 font-medium">Channel</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Insights</th>
                    <th className="px-3 py-2 font-medium">Turns</th>
                    <th className="px-3 py-2 font-medium">Started</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {calls.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">
                          {c.contactName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {c.accountName}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 capitalize text-slate-700">
                        {c.channel}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[c.status]}`}
                        >
                          {STATUS_LABEL[c.status]}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {c.insightCount}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {c.channel === "phone" ? "—" : c.transcriptCount}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">
                        {new Date(c.startedAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          href={`/calls/${c.id}`}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-1.5">
            <Ban className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">
              Opted-Out Contacts
            </h2>
          </div>
          {optOuts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500">
              No opt-outs recorded. Any contact who asks not to be called again
              is blocked server-side before minting tokens.
            </div>
          ) : (
            <ul className="space-y-2 text-xs">
              {optOuts.map((o) => (
                <li
                  key={o.id}
                  className="rounded-lg border border-amber-200 bg-amber-50 p-2.5"
                >
                  <div className="font-medium text-amber-950">
                    {o.phoneE164 ?? o.contactNameNormalized ?? "Contact"}
                  </div>
                  {o.accountName ? (
                    <div className="text-[11px] text-amber-800">
                      {o.accountName}
                    </div>
                  ) : null}
                  <div className="mt-1 text-[11px] text-slate-700">
                    {o.reason}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
