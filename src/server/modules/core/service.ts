import { and, desc, eq, isNull, lte, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  activities,
  contacts,
  leads,
  opportunities,
  opportunityStageHistory,
  pipelineStages,
  tasks,
  users,
  voiceCalls,
} from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import { PHONE_TRANSCRIPT_UPGRADE_MESSAGE } from "@/server/modules/calls/config";

export type CoreErrorCode =
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "VALIDATION_FAILED"
  | "CONFLICT";

export class CoreError extends Error {
  constructor(
    public readonly code: CoreErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CoreError";
  }
}

export interface PipelineStageSeed {
  key: string;
  name: string;
  position: number;
  probability: number;
  isWon: boolean;
  isLost: boolean;
  allowedNextKeys: string[];
  isSample: boolean;
}

/**
 * Sample pipeline stages — visibly labelled "sample, not approved by OSWAR Teck".
 */
export const DEFAULT_PIPELINE_STAGES: PipelineStageSeed[] = [
  {
    key: "new_lead",
    name: "New Lead",
    position: 1,
    probability: 10,
    isWon: false,
    isLost: false,
    allowedNextKeys: ["discovery", "closed_lost"],
    isSample: true,
  },
  {
    key: "discovery",
    name: "Discovery",
    position: 2,
    probability: 20,
    isWon: false,
    isLost: false,
    allowedNextKeys: ["demo_scheduled", "proposal", "new_lead", "closed_lost"],
    isSample: true,
  },
  {
    key: "demo_scheduled",
    name: "Demo Scheduled",
    position: 3,
    probability: 40,
    isWon: false,
    isLost: false,
    allowedNextKeys: ["proposal", "discovery", "closed_lost"],
    isSample: true,
  },
  {
    key: "proposal",
    name: "Proposal / Quote",
    position: 4,
    probability: 65,
    isWon: false,
    isLost: false,
    allowedNextKeys: ["negotiation", "closed_won", "demo_scheduled", "closed_lost"],
    isSample: true,
  },
  {
    key: "negotiation",
    name: "Negotiation / PO",
    position: 5,
    probability: 85,
    isWon: false,
    isLost: false,
    allowedNextKeys: ["closed_won", "proposal", "closed_lost"],
    isSample: true,
  },
  {
    key: "closed_won",
    name: "Closed Won",
    position: 6,
    probability: 100,
    isWon: true,
    isLost: false,
    allowedNextKeys: [],
    isSample: true,
  },
  {
    key: "closed_lost",
    name: "Closed Lost",
    position: 7,
    probability: 0,
    isWon: false,
    isLost: true,
    allowedNextKeys: ["discovery"],
    isSample: true,
  },
];

export function isStageTransitionAllowed(
  fromStage: Pick<PipelineStageSeed, "key" | "allowedNextKeys">,
  toStageKey: string,
): boolean {
  if (fromStage.key === toStageKey) return false;
  return fromStage.allowedNextKeys.includes(toStageKey);
}

export async function listPipelineStages(db: Database) {
  return db
    .select()
    .from(pipelineStages)
    .orderBy(pipelineStages.position);
}

export async function listOpportunities(
  db: Database,
  filters?: { stageKey?: string; accountId?: string; limit?: number },
) {
  const conditions = [];
  if (filters?.stageKey) conditions.push(eq(opportunities.stageKey, filters.stageKey));
  if (filters?.accountId) conditions.push(eq(opportunities.accountId, filters.accountId));

  const rows = await db
    .select({
      id: opportunities.id,
      title: opportunities.title,
      accountId: opportunities.accountId,
      accountName: accounts.displayName,
      accountIndustry: accounts.industry,
      leadId: opportunities.leadId,
      stageKey: opportunities.stageKey,
      stageName: pipelineStages.name,
      probability: pipelineStages.probability,
      isWon: pipelineStages.isWon,
      isLost: pipelineStages.isLost,
      amountPaise: opportunities.amountPaise,
      currency: opportunities.currency,
      region: opportunities.region,
      expectedCloseDate: opportunities.expectedCloseDate,
      nextAction: opportunities.nextAction,
      nextActionDueAt: opportunities.nextActionDueAt,
      ownerName: users.name,
      ownerId: opportunities.ownerId,
      lastActivityAt: opportunities.lastActivityAt,
      isSample: opportunities.isSample,
      createdAt: opportunities.createdAt,
    })
    .from(opportunities)
    .innerJoin(accounts, eq(opportunities.accountId, accounts.id))
    .innerJoin(pipelineStages, eq(opportunities.stageKey, pipelineStages.key))
    .leftJoin(users, eq(opportunities.ownerId, users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(opportunities.updatedAt))
    .limit(Math.min(Math.max(filters?.limit ?? 100, 1), 200));

  return rows.map((r) => ({
    ...r,
    nextActionDueAt: r.nextActionDueAt?.toISOString() ?? null,
    lastActivityAt: r.lastActivityAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createOpportunity(
  db: Database,
  audit: AuditService,
  input: {
    accountId?: string;
    leadId?: string | null;
    title: string;
    amountPaise: number;
    region?: string | null;
    expectedCloseDate?: string | null;
    nextAction?: string | null;
    nextActionDueAt?: string | null;
    ownerId?: string | null;
    actorId: string;
  },
) {
  let resolvedAccountId = input.accountId ?? null;
  let resolvedFacilityId: string | null = null;
  let resolvedContactId: string | null = null;

  if (input.leadId) {
    const [lead] = await db
      .select({
        id: leads.id,
        accountId: leads.accountId,
        facilityId: leads.facilityId,
        primaryContactId: leads.primaryContactId,
      })
      .from(leads)
      .where(eq(leads.id, input.leadId))
      .limit(1);
    if (!lead) {
      throw new CoreError("NOT_FOUND", "Lead not found");
    }
    resolvedAccountId = lead.accountId;
    resolvedFacilityId = lead.facilityId;
    resolvedContactId = lead.primaryContactId;
  }

  if (!resolvedAccountId) {
    throw new CoreError("VALIDATION_FAILED", "Select a lead or account");
  }

  const [acct] = await db
    .select({ id: accounts.id, hqState: accounts.hqState })
    .from(accounts)
    .where(and(eq(accounts.id, resolvedAccountId), isNull(accounts.mergedIntoId)))
    .limit(1);
  if (!acct) {
    throw new CoreError("NOT_FOUND", "Account not found");
  }

  const initialStageKey = "new_lead";
  const [stage] = await db
    .select({ key: pipelineStages.key, name: pipelineStages.name })
    .from(pipelineStages)
    .where(eq(pipelineStages.key, initialStageKey))
    .limit(1);
  if (!stage) {
    throw new CoreError("VALIDATION_FAILED", "Pipeline stages are not seeded");
  }

  const nextDue = input.nextActionDueAt ? new Date(input.nextActionDueAt) : null;
  const now = new Date();

  const created = await db.transaction(async (tx) => {
    const [opp] = await tx
      .insert(opportunities)
      .values({
        accountId: acct.id,
        leadId: input.leadId ?? null,
        facilityId: resolvedFacilityId,
        primaryContactId: resolvedContactId,
        ownerId: input.ownerId ?? input.actorId,
        title: input.title.trim(),
        stageKey: initialStageKey,
        amountPaise: Math.max(0, Math.round(input.amountPaise)),
        currency: "INR",
        region: input.region?.trim() || acct.hqState || null,
        expectedCloseDate: input.expectedCloseDate?.trim() || null,
        nextAction: input.nextAction?.trim() || "Confirm discovery call with plant team",
        nextActionDueAt: nextDue,
        lastActivityAt: now,
        isSample: true,
      })
      .returning({ id: opportunities.id });

    const oppId = opp!.id;

    await tx.insert(opportunityStageHistory).values({
      opportunityId: oppId,
      fromStageKey: null,
      toStageKey: initialStageKey,
      reason: input.leadId ? "Created from qualified/reviewed lead" : "Deal created manually",
      changedBy: input.actorId,
      changedByType: "user",
    });

    await tx.insert(activities).values({
      accountId: acct.id,
      opportunityId: oppId,
      contactId: resolvedContactId,
      type: "stage_change",
      direction: "internal",
      summary: `Deal created: ${input.title.trim()} (${stage.name})`,
      body: input.leadId
        ? `Created from lead ${input.leadId}.`
        : "Created directly on account.",
      metadata: {
        toStageKey: initialStageKey,
        amountPaise: Math.max(0, Math.round(input.amountPaise)),
      },
      actorType: "user",
      actorId: input.actorId,
      occurredAt: now,
    });

    return { id: oppId };
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "opportunity.created",
    entityType: "opportunity",
    entityId: created.id,
    changes: {
      accountId: acct.id,
      leadId: input.leadId ?? null,
      stageKey: initialStageKey,
      amountPaise: Math.max(0, Math.round(input.amountPaise)),
    },
  });

  return created;
}

export async function moveOpportunityStage(
  db: Database,
  audit: AuditService,
  input: {
    opportunityId: string;
    toStageKey: string;
    reason: string;
    nextAction?: string | null;
    nextActionDueAt?: string | null;
    actorId: string;
    actorType?: "user" | "system" | "agent";
  },
) {
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 3) {
    throw new CoreError(
      "VALIDATION_FAILED",
      "A reason (at least 3 characters) is required for every stage change",
    );
  }

  const allStages = await db.select().from(pipelineStages);
  const stageMap = new Map(allStages.map((s) => [s.key, s]));
  const targetStage = stageMap.get(input.toStageKey);
  if (!targetStage) {
    throw new CoreError("VALIDATION_FAILED", `Unknown stage: ${input.toStageKey}`);
  }

  const now = new Date();
  const actorType = input.actorType ?? "user";

  const result = await db.transaction(async (tx) => {
    const [opp] = await tx
      .select()
      .from(opportunities)
      .where(eq(opportunities.id, input.opportunityId))
      .limit(1);

    if (!opp) {
      throw new CoreError("NOT_FOUND", "Opportunity not found");
    }

    const fromStage = stageMap.get(opp.stageKey);
    if (!fromStage || !isStageTransitionAllowed(fromStage, input.toStageKey)) {
      throw new CoreError(
        "INVALID_TRANSITION",
        `Stage move from '${fromStage?.name ?? opp.stageKey}' to '${targetStage.name}' is not allowed`,
      );
    }

    const updates: Partial<typeof opportunities.$inferInsert> = {
      stageKey: targetStage.key,
      lastActivityAt: now,
      updatedAt: now,
    };

    if (targetStage.isLost) {
      updates.lostReason = cleanReason;
    } else if (fromStage.isLost) {
      updates.lostReason = null;
    }

    if (input.nextAction !== undefined) {
      updates.nextAction = input.nextAction?.trim() || null;
    }
    if (input.nextActionDueAt !== undefined) {
      updates.nextActionDueAt = input.nextActionDueAt
        ? new Date(input.nextActionDueAt)
        : null;
    }

    await tx
      .update(opportunities)
      .set(updates)
      .where(eq(opportunities.id, opp.id));

    await tx.insert(opportunityStageHistory).values({
      opportunityId: opp.id,
      fromStageKey: fromStage.key,
      toStageKey: targetStage.key,
      reason: cleanReason,
      changedBy: actorType === "user" ? input.actorId : null,
      changedByType: actorType,
    });

    await tx.insert(activities).values({
      accountId: opp.accountId,
      opportunityId: opp.id,
      contactId: opp.primaryContactId,
      type: "stage_change",
      direction: "internal",
      summary: `Stage moved: ${fromStage.name} → ${targetStage.name}`,
      body: cleanReason,
      metadata: {
        fromStageKey: fromStage.key,
        toStageKey: targetStage.key,
        reason: cleanReason,
      },
      actorType,
      actorId: actorType === "user" ? input.actorId : null,
      occurredAt: now,
    });

    return {
      id: opp.id,
      fromStageKey: fromStage.key,
      toStageKey: targetStage.key,
      toStageName: targetStage.name,
    };
  });

  await audit.record({
    actorType,
    actorId: actorType === "user" ? input.actorId : null,
    action: "opportunity.stage_changed",
    entityType: "opportunity",
    entityId: result.id,
    changes: {
      fromStageKey: result.fromStageKey,
      toStageKey: result.toStageKey,
      reason: cleanReason,
    },
  });

  return result;
}

export async function getOpportunityDetail(db: Database, opportunityId: string) {
  const [row] = await db
    .select({
      id: opportunities.id,
      title: opportunities.title,
      accountId: opportunities.accountId,
      accountName: accounts.displayName,
      accountIndustry: accounts.industry,
      leadId: opportunities.leadId,
      facilityId: opportunities.facilityId,
      primaryContactId: opportunities.primaryContactId,
      contactName: contacts.fullName,
      ownerId: opportunities.ownerId,
      ownerName: users.name,
      stageKey: opportunities.stageKey,
      stageName: pipelineStages.name,
      probability: pipelineStages.probability,
      allowedNextKeys: pipelineStages.allowedNextKeys,
      isWon: pipelineStages.isWon,
      isLost: pipelineStages.isLost,
      amountPaise: opportunities.amountPaise,
      currency: opportunities.currency,
      region: opportunities.region,
      expectedCloseDate: opportunities.expectedCloseDate,
      nextAction: opportunities.nextAction,
      nextActionDueAt: opportunities.nextActionDueAt,
      lostReason: opportunities.lostReason,
      lastActivityAt: opportunities.lastActivityAt,
      isSample: opportunities.isSample,
      createdAt: opportunities.createdAt,
      updatedAt: opportunities.updatedAt,
    })
    .from(opportunities)
    .innerJoin(accounts, eq(opportunities.accountId, accounts.id))
    .innerJoin(pipelineStages, eq(opportunities.stageKey, pipelineStages.key))
    .leftJoin(contacts, eq(opportunities.primaryContactId, contacts.id))
    .leftJoin(users, eq(opportunities.ownerId, users.id))
    .where(eq(opportunities.id, opportunityId))
    .limit(1);

  if (!row) return null;

  const [history, relatedActivities, relatedTasks, stages] = await Promise.all([
    db
      .select({
        id: opportunityStageHistory.id,
        fromStageKey: opportunityStageHistory.fromStageKey,
        toStageKey: opportunityStageHistory.toStageKey,
        reason: opportunityStageHistory.reason,
        changedByType: opportunityStageHistory.changedByType,
        changedByName: users.name,
        createdAt: opportunityStageHistory.createdAt,
      })
      .from(opportunityStageHistory)
      .leftJoin(users, eq(opportunityStageHistory.changedBy, users.id))
      .where(eq(opportunityStageHistory.opportunityId, row.id))
      .orderBy(desc(opportunityStageHistory.createdAt)),
    db
      .select()
      .from(activities)
      .where(eq(activities.opportunityId, row.id))
      .orderBy(desc(activities.occurredAt))
      .limit(50),
    db
      .select()
      .from(tasks)
      .where(eq(tasks.opportunityId, row.id))
      .orderBy(tasks.dueAt)
      .limit(50),
    listPipelineStages(db),
  ]);

  return {
    opportunity: {
      ...row,
      nextActionDueAt: row.nextActionDueAt?.toISOString() ?? null,
      lastActivityAt: row.lastActivityAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    history: history.map((h) => ({ ...h, createdAt: h.createdAt.toISOString() })),
    activities: relatedActivities.map((a) => ({
      ...a,
      occurredAt: a.occurredAt.toISOString(),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
    tasks: relatedTasks.map((t) => ({
      ...t,
      dueAt: t.dueAt.toISOString(),
      completedAt: t.completedAt?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    allowedNextStages: stages.filter((s) => row.allowedNextKeys.includes(s.key)),
  };
}

export interface TimelineEntry {
  id: string;
  source: "activity" | "voice_call";
  type: string;
  direction: string | null;
  summary: string;
  body: string | null;
  href: string | null;
  actorType: string;
  occurredAt: string;
  meta: Record<string, unknown> | null;
}

export async function getAccountTimeline(
  db: Database,
  accountId: string,
): Promise<{
  account: {
    id: string;
    displayName: string;
    industry: string;
    hqCity: string | null;
    hqState: string | null;
    domain: string | null;
  } | null;
  timeline: TimelineEntry[];
  opportunities: Awaited<ReturnType<typeof listOpportunities>>;
  tasks: Array<{
    id: string;
    taskType: string;
    title: string;
    status: string;
    dueAt: string;
  }>;
}> {
  const [account] = await db
    .select({
      id: accounts.id,
      displayName: accounts.displayName,
      industry: accounts.industry,
      hqCity: accounts.hqCity,
      hqState: accounts.hqState,
      domain: accounts.domain,
    })
    .from(accounts)
    .where(eq(accounts.id, accountId))
    .limit(1);

  if (!account) {
    return { account: null, timeline: [], opportunities: [], tasks: [] };
  }

  const [activityRows, callRows, opps, taskRows] = await Promise.all([
    db
      .select()
      .from(activities)
      .where(eq(activities.accountId, accountId))
      .orderBy(desc(activities.occurredAt))
      .limit(100),
    db
      .select({
        id: voiceCalls.id,
        contactName: voiceCalls.contactName,
        channel: voiceCalls.channel,
        status: voiceCalls.status,
        summary: voiceCalls.summary,
        startedAt: voiceCalls.startedAt,
      })
      .from(voiceCalls)
      .where(eq(voiceCalls.accountId, accountId))
      .orderBy(desc(voiceCalls.startedAt))
      .limit(50),
    listOpportunities(db, { accountId, limit: 50 }),
    db
      .select({
        id: tasks.id,
        taskType: tasks.taskType,
        title: tasks.title,
        status: tasks.status,
        dueAt: tasks.dueAt,
      })
      .from(tasks)
      .where(eq(tasks.accountId, accountId))
      .orderBy(tasks.dueAt)
      .limit(50),
  ]);

  const entries: TimelineEntry[] = [
    ...activityRows.map((a) => ({
      id: `act-${a.id}`,
      source: "activity" as const,
      type: a.type,
      direction: a.direction,
      summary: a.summary,
      body: a.body,
      href: a.opportunityId ? `/opportunities/${a.opportunityId}` : null,
      actorType: a.actorType,
      occurredAt: a.occurredAt.toISOString(),
      meta: a.metadata ?? null,
    })),
    ...callRows.map((c) => ({
      id: `call-${c.id}`,
      source: "voice_call" as const,
      type: "call",
      direction: "outbound",
      summary: `${c.channel === "phone" ? "Phone" : "Browser demo"} call with ${c.contactName} (${c.status.replaceAll("_", " ")})`,
      body:
        c.summary ??
        (c.channel === "phone" ? PHONE_TRANSCRIPT_UPGRADE_MESSAGE : null),
      href: `/calls/${c.id}`,
      actorType: "agent",
      occurredAt: c.startedAt.toISOString(),
      meta: { channel: c.channel, status: c.status },
    })),
  ].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));

  return {
    account,
    timeline: entries,
    opportunities: opps,
    tasks: taskRows.map((t) => ({ ...t, dueAt: t.dueAt.toISOString() })),
  };
}

export async function createActivity(
  db: Database,
  input: {
    accountId: string;
    opportunityId?: string | null;
    contactId?: string | null;
    type:
      | "note"
      | "call"
      | "email"
      | "whatsapp"
      | "web_chat"
      | "task"
      | "stage_change"
      | "demo"
      | "quote"
      | "order"
      | "payment"
      | "system";
    direction?: "inbound" | "outbound" | "internal" | null;
    summary: string;
    body?: string | null;
    metadata?: Record<string, unknown> | null;
    actorType?: "user" | "system" | "agent";
    actorId?: string | null;
  },
) {
  const now = new Date();
  const [inserted] = await db
    .insert(activities)
    .values({
      accountId: input.accountId,
      opportunityId: input.opportunityId ?? null,
      contactId: input.contactId ?? null,
      type: input.type,
      direction: input.direction ?? "internal",
      summary: input.summary.trim(),
      body: input.body?.trim() || null,
      metadata: input.metadata ?? null,
      actorType: input.actorType ?? "user",
      actorId: input.actorId ?? null,
      occurredAt: now,
    })
    .returning();

  if (input.opportunityId) {
    await db
      .update(opportunities)
      .set({ lastActivityAt: now, updatedAt: now })
      .where(eq(opportunities.id, input.opportunityId));
  }

  return inserted!;
}

export async function createTaskRecord(
  db: Database,
  audit: AuditService,
  input: {
    accountId?: string | null;
    opportunityId?: string | null;
    contactId?: string | null;
    taskType:
      | "follow_up"
      | "callback"
      | "reminder"
      | "demo_prep"
      | "renewal"
      | "expansion"
      | "approval"
      | "other";
    title: string;
    description?: string | null;
    dueAt: Date;
    idempotencyKey?: string | null;
    payload?: Record<string, unknown> | null;
    actorId: string;
  },
) {
  const [inserted] = await db
    .insert(tasks)
    .values({
      accountId: input.accountId ?? null,
      opportunityId: input.opportunityId ?? null,
      contactId: input.contactId ?? null,
      taskType: input.taskType,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      status: "pending",
      dueAt: input.dueAt,
      assigneeId: input.actorId,
      idempotencyKey: input.idempotencyKey ?? null,
      payload: input.payload ?? null,
      createdBy: input.actorId,
    })
    .onConflictDoNothing()
    .returning();

  if (inserted) {
    await audit.record({
      actorType: "user",
      actorId: input.actorId,
      action: "task.created",
      entityType: "task",
      entityId: inserted.id,
      changes: {
        taskType: input.taskType,
        dueAt: input.dueAt.toISOString(),
      },
    });
    if (input.accountId) {
      await createActivity(db, {
        accountId: input.accountId,
        opportunityId: input.opportunityId ?? null,
        contactId: input.contactId ?? null,
        type: "task",
        direction: "internal",
        summary: `Task created: ${input.title.trim()}`,
        body: input.description?.trim() || null,
        metadata: { taskId: inserted.id, taskType: input.taskType },
        actorType: "user",
        actorId: input.actorId,
      });
    }
  }

  return inserted ?? null;
}

export async function listTasks(
  db: Database,
  filters?: { status?: string; limit?: number },
) {
  const rows = await db
    .select({
      id: tasks.id,
      accountId: tasks.accountId,
      accountName: accounts.displayName,
      opportunityId: tasks.opportunityId,
      opportunityTitle: opportunities.title,
      taskType: tasks.taskType,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      dueAt: tasks.dueAt,
      completedAt: tasks.completedAt,
      lastError: tasks.lastError,
      attempts: tasks.attempts,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .leftJoin(accounts, eq(tasks.accountId, accounts.id))
    .leftJoin(opportunities, eq(tasks.opportunityId, opportunities.id))
    .where(filters?.status ? eq(tasks.status, filters.status) : undefined)
    .orderBy(tasks.dueAt)
    .limit(Math.min(Math.max(filters?.limit ?? 100, 1), 200));

  return rows.map((r) => ({
    ...r,
    dueAt: r.dueAt.toISOString(),
    completedAt: r.completedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function updateTaskStatus(
  db: Database,
  audit: AuditService,
  input: {
    taskId: string;
    status: "completed" | "cancelled";
    actorId: string;
  },
) {
  const now = new Date();
  const [updated] = await db
    .update(tasks)
    .set({
      status: input.status,
      completedAt: input.status === "completed" ? now : null,
      updatedAt: now,
    })
    .where(eq(tasks.id, input.taskId))
    .returning();

  if (!updated) {
    throw new CoreError("NOT_FOUND", "Task not found");
  }

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: `task.${input.status}`,
    entityType: "task",
    entityId: updated.id,
    changes: { status: input.status },
  });

  return {
    id: updated.id,
    status: updated.status,
    completedAt: updated.completedAt?.toISOString() ?? null,
  };
}

/**
 * Atomically claims due tasks using FOR UPDATE SKIP LOCKED (same pattern as discovery_jobs).
 */
export async function claimDueTasks(
  db: Database,
  input: { workerId: string; limit?: number; now?: Date },
) {
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 50);
  const now = input.now ?? new Date();

  const claimed = await db.execute<{
    id: string;
    account_id: string | null;
    opportunity_id: string | null;
    contact_id: string | null;
    task_type: string;
    title: string;
    payload: Record<string, unknown> | null;
  }>(sql`
    WITH candidate AS (
      SELECT id
      FROM tasks
      WHERE status IN ('pending', 'queued')
        AND due_at <= ${now}
        AND attempts < max_attempts
      ORDER BY due_at ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE tasks t
    SET status = 'running',
        attempts = t.attempts + 1,
        locked_at = ${now},
        locked_by = ${input.workerId},
        updated_at = ${now}
    FROM candidate
    WHERE t.id = candidate.id
    RETURNING t.id, t.account_id, t.opportunity_id, t.contact_id, t.task_type, t.title, t.payload
  `);

  return claimed.rows;
}

export async function markDueTasksProcessedCount(db: Database): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tasks)
    .where(and(eq(tasks.status, "pending"), lte(tasks.dueAt, new Date())));
  return row?.count ?? 0;
}
