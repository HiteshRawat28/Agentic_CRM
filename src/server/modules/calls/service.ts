import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  voiceCallInsights,
  voiceCalls,
  voiceCallTranscripts,
  voiceOptOuts,
} from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import {
  normalizeContactName,
  PHONE_TRANSCRIPT_UPGRADE_MESSAGE,
  type VoiceInsightCategory,
} from "./config";
import { cancelPendingTasksForOptOut } from "@/server/modules/tasks/processor";

export type CallsErrorCode =
  | "NOT_FOUND"
  | "OPTED_OUT"
  | "INVALID_STATE"
  | "VALIDATION_FAILED";

export class CallsError extends Error {
  constructor(
    public readonly code: CallsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CallsError";
  }
}

export interface CallSummaryRow {
  id: string;
  accountId: string;
  accountName: string;
  accountIndustry: string;
  contactName: string;
  phoneE164: string | null;
  channel: "browser" | "phone";
  status: "active" | "completed" | "failed" | "opted_out" | "transfer_requested";
  summary: string | null;
  endedReason: string | null;
  provider: string;
  turnCount: number;
  insightCount: number;
  transcriptCount: number;
  startedAt: string;
  endedAt: string | null;
}

export interface CallOptOutRow {
  id: string;
  accountId: string | null;
  accountName: string | null;
  contactNameNormalized: string | null;
  phoneE164: string | null;
  channel: string;
  reason: string;
  sourceCallId: string | null;
  createdAt: string;
}

export interface CallDetailView {
  call: {
    id: string;
    accountId: string;
    accountName: string;
    accountIndustry: string;
    contactName: string;
    phoneE164: string | null;
    channel: "browser" | "phone";
    status: "active" | "completed" | "failed" | "opted_out" | "transfer_requested";
    summary: string | null;
    endedReason: string | null;
    provider: string;
    externalCallSid: string | null;
    turnCount: number;
    startedAt: string;
    endedAt: string | null;
  };
  transcriptAvailable: boolean;
  transcriptNotice: string | null;
  transcript: Array<{
    id: string;
    speaker: "user" | "assistant" | "system";
    text: string;
    sequence: number;
    createdAt: string;
  }>;
  insights: Array<{
    id: string;
    category: string;
    note: string;
    createdAt: string;
  }>;
}

export type CallToolPayload =
  | {
      toolName: "saveInsight";
      args: { category: VoiceInsightCategory; note: string };
    }
  | {
      toolName: "requestTransfer";
      args: { reason: string };
    }
  | {
      toolName: "recordOptOut";
      args: { reason: string };
    }
  | {
      toolName: "endCall";
      args: { reason: string; summary: string };
    };

export async function findActiveOptOut(
  db: Database,
  input: {
    accountId?: string | null;
    contactName?: string | null;
    phoneE164?: string | null;
  },
): Promise<{ id: string; reason: string } | null> {
  const conditions = [];
  if (input.phoneE164?.trim()) {
    conditions.push(eq(voiceOptOuts.phoneE164, input.phoneE164.trim()));
  }
  if (input.accountId && input.contactName?.trim()) {
    conditions.push(
      and(
        eq(voiceOptOuts.accountId, input.accountId),
        eq(
          voiceOptOuts.contactNameNormalized,
          normalizeContactName(input.contactName),
        ),
      ),
    );
  }
  if (conditions.length === 0) return null;

  const [row] = await db
    .select({ id: voiceOptOuts.id, reason: voiceOptOuts.reason })
    .from(voiceOptOuts)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions))
    .limit(1);

  return row ?? null;
}

export async function createBrowserCallRecord(
  db: Database,
  audit: AuditService,
  input: {
    accountId: string;
    contactName: string;
    createdBy: string;
  },
): Promise<{ id: string; startedAt: string }> {
  const contactNameNormalized = normalizeContactName(input.contactName);
  const [inserted] = await db
    .insert(voiceCalls)
    .values({
      accountId: input.accountId,
      contactName: input.contactName.trim(),
      contactNameNormalized,
      channel: "browser",
      status: "active",
      provider: "gemini_live",
      createdBy: input.createdBy,
    })
    .returning({ id: voiceCalls.id, startedAt: voiceCalls.startedAt });

  const call = inserted!;
  await audit.record({
    actorType: "user",
    actorId: input.createdBy,
    action: "voice_call.started",
    entityType: "voice_call",
    entityId: call.id,
    changes: {
      channel: "browser",
      provider: "gemini_live",
      accountId: input.accountId,
      contactName: input.contactName.trim(),
    },
  });

  return { id: call.id, startedAt: call.startedAt.toISOString() };
}

export async function executeCallTool(
  db: Database,
  audit: AuditService,
  input: {
    callId: string;
    payload: CallToolPayload;
    actorId: string;
  },
): Promise<Record<string, unknown>> {
  const [call] = await db
    .select({
      id: voiceCalls.id,
      accountId: voiceCalls.accountId,
      contactNameNormalized: voiceCalls.contactNameNormalized,
      phoneE164: voiceCalls.phoneE164,
      channel: voiceCalls.channel,
      status: voiceCalls.status,
    })
    .from(voiceCalls)
    .where(eq(voiceCalls.id, input.callId))
    .limit(1);

  if (!call) {
    throw new CallsError("NOT_FOUND", "Call record not found");
  }

  const { payload } = input;

  if (payload.toolName === "saveInsight") {
    const [insight] = await db
      .insert(voiceCallInsights)
      .values({
        callId: call.id,
        accountId: call.accountId,
        category: payload.args.category,
        note: payload.args.note.trim(),
      })
      .returning({ id: voiceCallInsights.id });

    await audit.record({
      actorType: "agent",
      actorId: input.actorId,
      action: "voice_call.insight_saved",
      entityType: "voice_call",
      entityId: call.id,
      changes: {
        insightId: insight!.id,
        category: payload.args.category,
      },
    });

    return { ok: true, saved: true, insightId: insight!.id };
  }

  if (payload.toolName === "requestTransfer") {
    if (call.status !== "opted_out") {
      await db
        .update(voiceCalls)
        .set({
          status: "transfer_requested",
          endedReason: payload.args.reason,
          updatedAt: new Date(),
        })
        .where(eq(voiceCalls.id, call.id));
    }

    await audit.record({
      actorType: "agent",
      actorId: input.actorId,
      action: "voice_call.transfer_requested",
      entityType: "voice_call",
      entityId: call.id,
      changes: { simulated: true, reason: payload.args.reason },
    });

    return {
      ok: true,
      simulated: true,
      transferred: false,
      message:
        "No live human transfer occurred (simulated). Offer to have a colleague follow up.",
    };
  }

  if (payload.toolName === "recordOptOut") {
    const existing = await findActiveOptOut(db, {
      accountId: call.accountId,
      contactName: call.contactNameNormalized,
      phoneE164: call.phoneE164,
    });

    let optOutId = existing?.id ?? null;
    if (!existing) {
      const [inserted] = await db
        .insert(voiceOptOuts)
        .values({
          accountId: call.accountId,
          contactNameNormalized: call.contactNameNormalized,
          phoneE164: call.phoneE164,
          channel: "all",
          reason: payload.args.reason.trim(),
          sourceCallId: call.id,
        })
        .returning({ id: voiceOptOuts.id });
      optOutId = inserted!.id;
    }

    await db
      .update(voiceCalls)
      .set({
        status: "opted_out",
        endedReason: payload.args.reason.trim(),
        updatedAt: new Date(),
      })
      .where(eq(voiceCalls.id, call.id));

    await cancelPendingTasksForOptOut(db, audit, {
      accountId: call.accountId,
      reason: payload.args.reason.trim(),
      actorId: input.actorId,
    });

    await audit.record({
      actorType: "agent",
      actorId: input.actorId,
      action: "voice_call.opt_out_recorded",
      entityType: "voice_call",
      entityId: call.id,
      changes: { optOutId, reason: payload.args.reason.trim() },
    });

    return { ok: true, optedOut: true, optOutId };
  }

  // endCall
  await db
    .update(voiceCalls)
    .set({
      summary: payload.args.summary.trim(),
      endedReason: payload.args.reason.trim(),
      updatedAt: new Date(),
    })
    .where(eq(voiceCalls.id, call.id));

  await audit.record({
    actorType: "agent",
    actorId: input.actorId,
    action: "voice_call.end_requested",
    entityType: "voice_call",
    entityId: call.id,
    changes: { reason: payload.args.reason.trim() },
  });

  return { ok: true, ending: true };
}

export async function completeCallRecord(
  db: Database,
  audit: AuditService,
  input: {
    callId: string;
    transcript: Array<{
      speaker: "user" | "assistant" | "system";
      text: string;
      sequence: number;
    }>;
    summary?: string | null;
    endedReason?: string | null;
    status?: "completed" | "failed" | "opted_out" | "transfer_requested";
    actorId: string;
  },
): Promise<{
  id: string;
  status: string;
  turnCount: number;
  summary: string | null;
}> {
  const [call] = await db
    .select({
      id: voiceCalls.id,
      status: voiceCalls.status,
      summary: voiceCalls.summary,
      endedReason: voiceCalls.endedReason,
    })
    .from(voiceCalls)
    .where(eq(voiceCalls.id, input.callId))
    .limit(1);

  if (!call) {
    throw new CallsError("NOT_FOUND", "Call record not found");
  }

  if (input.transcript.length > 0) {
    const cleanTurns = input.transcript
      .map((turn, idx) => ({
        callId: call.id,
        speaker: turn.speaker,
        text: turn.text.trim(),
        sequence: Number.isInteger(turn.sequence) ? turn.sequence : idx,
      }))
      .filter((t) => t.text.length > 0);

    if (cleanTurns.length > 0) {
      await db
        .insert(voiceCallTranscripts)
        .values(cleanTurns)
        .onConflictDoNothing({
          target: [voiceCallTranscripts.callId, voiceCallTranscripts.sequence],
        });
    }
  }

  // Preserve terminal compliance/escalation statuses recorded by tools.
  const nextStatus =
    call.status === "opted_out" || call.status === "transfer_requested"
      ? call.status
      : (input.status ?? "completed");

  const finalSummary = input.summary?.trim() || call.summary || null;
  const finalReason = input.endedReason?.trim() || call.endedReason || null;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voiceCallTranscripts)
    .where(eq(voiceCallTranscripts.callId, call.id));

  const turnCount = countRow?.count ?? 0;

  await db
    .update(voiceCalls)
    .set({
      status: nextStatus,
      summary: finalSummary,
      endedReason: finalReason,
      turnCount,
      endedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(voiceCalls.id, call.id));

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "voice_call.completed",
    entityType: "voice_call",
    entityId: call.id,
    changes: {
      status: nextStatus,
      turnCount,
      hasSummary: Boolean(finalSummary),
    },
  });

  return {
    id: call.id,
    status: nextStatus,
    turnCount,
    summary: finalSummary,
  };
}

export async function listCalls(
  db: Database,
  limit = 50,
): Promise<CallSummaryRow[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const rows = await db
    .select({
      id: voiceCalls.id,
      accountId: voiceCalls.accountId,
      accountName: accounts.displayName,
      accountIndustry: accounts.industry,
      contactName: voiceCalls.contactName,
      phoneE164: voiceCalls.phoneE164,
      channel: voiceCalls.channel,
      status: voiceCalls.status,
      summary: voiceCalls.summary,
      endedReason: voiceCalls.endedReason,
      provider: voiceCalls.provider,
      turnCount: voiceCalls.turnCount,
      startedAt: voiceCalls.startedAt,
      endedAt: voiceCalls.endedAt,
    })
    .from(voiceCalls)
    .innerJoin(accounts, eq(voiceCalls.accountId, accounts.id))
    .orderBy(desc(voiceCalls.startedAt))
    .limit(safeLimit);

  if (rows.length === 0) return [];

  const callIds = rows.map((r) => r.id);

  const [insightCounts, transcriptCounts] = await Promise.all([
    db
      .select({
        callId: voiceCallInsights.callId,
        count: sql<number>`count(*)::int`,
      })
      .from(voiceCallInsights)
      .where(inArray(voiceCallInsights.callId, callIds))
      .groupBy(voiceCallInsights.callId),
    db
      .select({
        callId: voiceCallTranscripts.callId,
        count: sql<number>`count(*)::int`,
      })
      .from(voiceCallTranscripts)
      .where(inArray(voiceCallTranscripts.callId, callIds))
      .groupBy(voiceCallTranscripts.callId),
  ]);

  const insightMap = new Map(insightCounts.map((r) => [r.callId, r.count]));
  const transcriptMap = new Map(transcriptCounts.map((r) => [r.callId, r.count]));

  return rows.map((r) => ({
    id: r.id,
    accountId: r.accountId,
    accountName: r.accountName,
    accountIndustry: r.accountIndustry,
    contactName: r.contactName,
    phoneE164: r.phoneE164,
    channel: r.channel as "browser" | "phone",
    status: r.status as CallSummaryRow["status"],
    summary: r.summary,
    endedReason: r.endedReason,
    provider: r.provider,
    turnCount: r.turnCount,
    insightCount: insightMap.get(r.id) ?? 0,
    transcriptCount:
      r.channel === "phone" ? 0 : (transcriptMap.get(r.id) ?? 0),
    startedAt: r.startedAt.toISOString(),
    endedAt: r.endedAt ? r.endedAt.toISOString() : null,
  }));
}

export async function listOptOuts(
  db: Database,
  limit = 50,
): Promise<CallOptOutRow[]> {
  const rows = await db
    .select({
      id: voiceOptOuts.id,
      accountId: voiceOptOuts.accountId,
      accountName: accounts.displayName,
      contactNameNormalized: voiceOptOuts.contactNameNormalized,
      phoneE164: voiceOptOuts.phoneE164,
      channel: voiceOptOuts.channel,
      reason: voiceOptOuts.reason,
      sourceCallId: voiceOptOuts.sourceCallId,
      createdAt: voiceOptOuts.createdAt,
    })
    .from(voiceOptOuts)
    .leftJoin(accounts, eq(voiceOptOuts.accountId, accounts.id))
    .orderBy(desc(voiceOptOuts.createdAt))
    .limit(Math.min(Math.max(limit, 1), 100));

  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getCallDetail(
  db: Database,
  callId: string,
): Promise<CallDetailView | null> {
  const [row] = await db
    .select({
      id: voiceCalls.id,
      accountId: voiceCalls.accountId,
      accountName: accounts.displayName,
      accountIndustry: accounts.industry,
      contactName: voiceCalls.contactName,
      phoneE164: voiceCalls.phoneE164,
      channel: voiceCalls.channel,
      status: voiceCalls.status,
      summary: voiceCalls.summary,
      endedReason: voiceCalls.endedReason,
      provider: voiceCalls.provider,
      externalCallSid: voiceCalls.externalCallSid,
      turnCount: voiceCalls.turnCount,
      startedAt: voiceCalls.startedAt,
      endedAt: voiceCalls.endedAt,
    })
    .from(voiceCalls)
    .innerJoin(accounts, eq(voiceCalls.accountId, accounts.id))
    .where(eq(voiceCalls.id, callId))
    .limit(1);

  if (!row) return null;

  const isPhone = row.channel === "phone";

  const [insights, transcriptRows] = await Promise.all([
    db
      .select({
        id: voiceCallInsights.id,
        category: voiceCallInsights.category,
        note: voiceCallInsights.note,
        createdAt: voiceCallInsights.createdAt,
      })
      .from(voiceCallInsights)
      .where(eq(voiceCallInsights.callId, row.id))
      .orderBy(asc(voiceCallInsights.createdAt)),
    // Part C: keep DB schema/code intact for phone transcripts, but never return/display them in UI.
    isPhone
      ? Promise.resolve([])
      : db
          .select({
            id: voiceCallTranscripts.id,
            speaker: voiceCallTranscripts.speaker,
            text: voiceCallTranscripts.text,
            sequence: voiceCallTranscripts.sequence,
            createdAt: voiceCallTranscripts.createdAt,
          })
          .from(voiceCallTranscripts)
          .where(eq(voiceCallTranscripts.callId, row.id))
          .orderBy(asc(voiceCallTranscripts.sequence)),
  ]);

  return {
    call: {
      id: row.id,
      accountId: row.accountId,
      accountName: row.accountName,
      accountIndustry: row.accountIndustry,
      contactName: row.contactName,
      phoneE164: row.phoneE164,
      channel: row.channel as "browser" | "phone",
      status: row.status as CallDetailView["call"]["status"],
      summary: row.summary,
      endedReason: row.endedReason,
      provider: row.provider,
      externalCallSid: row.externalCallSid,
      turnCount: row.turnCount,
      startedAt: row.startedAt.toISOString(),
      endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    },
    transcriptAvailable: !isPhone,
    transcriptNotice: isPhone ? PHONE_TRANSCRIPT_UPGRADE_MESSAGE : null,
    transcript: transcriptRows.map((t) => ({
      id: t.id,
      speaker: t.speaker as "user" | "assistant" | "system",
      text: t.text,
      sequence: t.sequence,
      createdAt: t.createdAt.toISOString(),
    })),
    insights: insights.map((i) => ({
      ...i,
      createdAt: i.createdAt.toISOString(),
    })),
  };
}
