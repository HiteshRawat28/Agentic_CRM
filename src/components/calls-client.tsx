"use client";

import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  PhoneCall,
  PhoneOff,
  Radio,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  INPUT_SAMPLE_RATE,
  PcmAudioPlayer,
  startMicCapture,
  type MicCaptureHandle,
} from "@/lib/voice-audio";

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
  at: string;
}

type CallState = "idle" | "connecting" | "active" | "ending" | "ended" | "error";

export function CallsClient({
  accounts,
  csrfToken,
  geminiConfigured,
}: {
  accounts: CallAccountOption[];
  csrfToken: string;
  geminiConfigured: boolean;
}) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [contactName, setContactName] = useState("Ravi Sharma (Fictional)");
  const [callState, setCallState] = useState<CallState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>("Ready to start demo");
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [toolEvents, setToolEvents] = useState<ToolEvent[]>([]);
  const [summary, setSummary] = useState<string | null>(null);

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

  const appendTranscript = useCallback(
    (speaker: "user" | "assistant", chunk: string) => {
      if (!chunk) return;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && !last.finalized) {
          return [
            ...prev.slice(0, -1),
            { ...last, text: `${last.text}${chunk}` },
          ];
        }
        return [
          ...prev,
          {
            id: `${speaker}-${Date.now()}-${prev.length}`,
            speaker,
            text: chunk,
            finalized: false,
          },
        ];
      });
    },
    [],
  );

  const finalizeTurns = useCallback(() => {
    setTranscript((prev) =>
      prev.map((line) => (line.finalized ? line : { ...line, finalized: true })),
    );
  }, []);

  const cleanupCall = useCallback(async (nextState: CallState, text: string) => {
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
  }, [finalizeTurns]);

  useEffect(() => {
    return () => {
      void cleanupCall("idle", "Ready");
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
    setSummary(null);
    setTranscript([]);
    setToolEvents([]);
    setCallState("connecting");
    setStatusText("Requesting locked ephemeral token...");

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
          model: string;
          apiVersion: string;
        };
        error?: { message?: string };
      } | null;

      if (!tokenRes.ok || !tokenBody?.data?.token) {
        setError(
          tokenBody?.error?.message ?? "Could not obtain Gemini Live token.",
        );
        setCallState("error");
        setStatusText("Token request failed");
        return;
      }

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

            const calls = message.toolCall?.functionCalls;
            if (calls && calls.length > 0) {
              const responses: Array<{
                id?: string;
                name: string;
                response: Record<string, unknown>;
              }> = [];

              for (const fc of calls) {
                const name = fc.name ?? "unknown";
                const args = (fc.args ?? {}) as Record<string, unknown>;
                setToolEvents((prev) => [
                  {
                    id: `${fc.id ?? name}-${Date.now()}-${prev.length}`,
                    name,
                    args,
                    at: new Date().toLocaleTimeString(),
                  },
                  ...prev,
                ]);

                if (name === "saveInsight") {
                  responses.push({
                    id: fc.id,
                    name,
                    response: { ok: true, saved: true, mode: "step_b_preview" },
                  });
                } else if (name === "requestTransfer") {
                  responses.push({
                    id: fc.id,
                    name,
                    response: {
                      ok: true,
                      simulated: true,
                      message:
                        "Transfer request simulated. No real human transfer occurred.",
                    },
                  });
                } else if (name === "recordOptOut") {
                  responses.push({
                    id: fc.id,
                    name,
                    response: {
                      ok: true,
                      optedOut: true,
                      mode: "step_b_preview",
                    },
                  });
                } else if (name === "endCall") {
                  const callSummary =
                    typeof args.summary === "string"
                      ? args.summary
                      : typeof args.reason === "string"
                        ? args.reason
                        : "Call ended by AI assistant.";
                  setSummary(callSummary);
                  responses.push({
                    id: fc.id,
                    name,
                    response: { ok: true, ending: true },
                  });
                  setCallState("ending");
                  setStatusText("AI requested endCall — closing shortly...");
                  endTimerRef.current = setTimeout(() => {
                    void cleanupCall("ended", "Call ended by AI assistant");
                  }, 1800);
                } else {
                  responses.push({
                    id: fc.id,
                    name,
                    response: { ok: false, error: `Unknown tool: ${name}` },
                  });
                }
              }

              sessionRef.current?.sendToolResponse({
                functionResponses: responses,
              });
            }
          },
          onerror: (event: ErrorEvent) => {
            setError(event?.message || "Gemini Live WebSocket error.");
            void cleanupCall("error", "Connection error");
          },
          onclose: (event: CloseEvent) => {
            if (sessionRef.current) {
              const reason = event?.reason
                ? `Closed (${event.code}): ${event.reason}`
                : "Disconnected";
              void cleanupCall("ended", reason);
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

      // Prompt the AI to deliver its mandatory opening immediately.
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
      await cleanupCall("error", "Failed to start call");
    }
  }

  async function handleEndCall() {
    await cleanupCall("ended", "Call ended by user");
  }

  const isRunning =
    callState === "connecting" ||
    callState === "active" ||
    callState === "ending";

  return (
    <div className="space-y-6">
      <div
        role="alert"
        className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
      >
        <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          DEMO: NO PHONE CALL PLACED — browser-to-Google Gemini Live audio only.
          No audio is stored.
        </span>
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
          </div>
          <span>
            Model: <code>gemini-3.8-live</code> (locked in ephemeral token) ·
            Saving to Postgres comes in Step C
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
            Live Transcript
          </h2>
          {transcript.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
              Click <strong>Start Demo Call</strong> and speak into your
              microphone. Input and output audio transcriptions appear here in
              real time.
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
                      ? "OSWAR Teck AI"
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
              Tool Events (preview)
            </h2>
          </div>
          {toolEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-xs text-slate-500">
              Tool calls (<code>saveInsight</code>,{" "}
              <code>requestTransfer</code>, <code>recordOptOut</code>,{" "}
              <code>endCall</code>) appear here when triggered during the call.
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
                    <span className="font-normal text-slate-500">{ev.at}</span>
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
    </div>
  );
}
