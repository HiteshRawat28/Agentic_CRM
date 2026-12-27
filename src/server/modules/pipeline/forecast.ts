import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  activities,
  buyerPos,
  conversations,
  demoBookings,
  leads,
  messages,
  opportunities,
  opportunityOwnerHistory,
  pipelineStages,
  salesOrders,
  users,
  voiceCalls,
} from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import {
  listOpportunities,
  listPipelineStages,
  moveOpportunityStage,
} from "@/server/modules/core/service";

export const FORECAST_ESTIMATE_LABEL = "rule-based estimate";
export const STALLED_DAYS_DEFAULT = 7;

export interface StalledEvaluation {
  isStalled: boolean;
  reasons: string[];
}

export function computeStalledFlag(
  opp: {
    isWon: boolean;
    isLost: boolean;
    nextAction: string | null;
    nextActionDueAt: string | Date | null;
    lastActivityAt: string | Date;
  },
  nowUtc: Date = new Date(),
  thresholdDays = STALLED_DAYS_DEFAULT,
): StalledEvaluation {
  if (opp.isWon || opp.isLost) {
    return { isStalled: false, reasons: [] };
  }

  const reasons: string[] = [];
  if (!opp.nextAction || !opp.nextAction.trim()) {
    reasons.push("missing_next_action");
  }
  if (opp.nextActionDueAt) {
    const dueMs =
      opp.nextActionDueAt instanceof Date
        ? opp.nextActionDueAt.getTime()
        : Date.parse(opp.nextActionDueAt);
    if (!Number.isNaN(dueMs) && dueMs < nowUtc.getTime()) {
      reasons.push("overdue_next_action");
    }
  }

  const lastMs =
    opp.lastActivityAt instanceof Date
      ? opp.lastActivityAt.getTime()
      : Date.parse(opp.lastActivityAt);
  if (
    !Number.isNaN(lastMs) &&
    nowUtc.getTime() - lastMs > thresholdDays * 24 * 60 * 60 * 1000
  ) {
    reasons.push(`inactive_over_${thresholdDays}d`);
  }

  return { isStalled: reasons.length > 0, reasons };
}

export interface ForecastDealInput {
  stageKey: string;
  stageName: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
  amountPaise: number;
  ownerName: string | null;
  region: string | null;
  expectedCloseDate: string | null;
}

export interface ForecastBucket {
  key: string;
  count: number;
  totalPaise: number;
  weightedPaise: number;
}

export interface WeightedForecastResult {
  label: string;
  totalOpenPaise: number;
  totalWeightedPaise: number;
  closedWonPaise: number;
  openCount: number;
  wonCount: number;
  lostCount: number;
  byStage: ForecastBucket[];
  byOwner: ForecastBucket[];
  byRegion: ForecastBucket[];
  byMonth: ForecastBucket[];
}

function addToBucket(
  map: Map<string, ForecastBucket>,
  key: string,
  amountPaise: number,
  weightedPaise: number,
) {
  const existing = map.get(key) ?? {
    key,
    count: 0,
    totalPaise: 0,
    weightedPaise: 0,
  };
  existing.count += 1;
  existing.totalPaise += amountPaise;
  existing.weightedPaise += weightedPaise;
  map.set(key, existing);
}

/**
 * Pure deterministic weighted forecast calculator.
 * Exact integer paise math: Math.round((amountPaise * probability) / 100).
 */
export function computeWeightedForecast(
  deals: ForecastDealInput[],
): WeightedForecastResult {
  let totalOpenPaise = 0;
  let totalWeightedPaise = 0;
  let closedWonPaise = 0;
  let openCount = 0;
  let wonCount = 0;
  let lostCount = 0;

  const byStage = new Map<string, ForecastBucket>();
  const byOwner = new Map<string, ForecastBucket>();
  const byRegion = new Map<string, ForecastBucket>();
  const byMonth = new Map<string, ForecastBucket>();

  for (const d of deals) {
    if (d.isWon) {
      wonCount += 1;
      closedWonPaise += d.amountPaise;
      continue;
    }
    if (d.isLost) {
      lostCount += 1;
      continue;
    }

    openCount += 1;
    const weighted = Math.round((d.amountPaise * d.probability) / 100);
    totalOpenPaise += d.amountPaise;
    totalWeightedPaise += weighted;

    addToBucket(byStage, d.stageName, d.amountPaise, weighted);
    addToBucket(byOwner, d.ownerName?.trim() || "Unassigned", d.amountPaise, weighted);
    addToBucket(byRegion, d.region?.trim() || "Unspecified", d.amountPaise, weighted);
    const month =
      d.expectedCloseDate && /^\d{4}-\d{2}/.test(d.expectedCloseDate)
        ? d.expectedCloseDate.slice(0, 7)
        : "Unscheduled";
    addToBucket(byMonth, month, d.amountPaise, weighted);
  }

  return {
    label: FORECAST_ESTIMATE_LABEL,
    totalOpenPaise,
    totalWeightedPaise,
    closedWonPaise,
    openCount,
    wonCount,
    lostCount,
    byStage: Array.from(byStage.values()),
    byOwner: Array.from(byOwner.values()).sort((a, b) => b.weightedPaise - a.weightedPaise),
    byRegion: Array.from(byRegion.values()).sort((a, b) => b.weightedPaise - a.weightedPaise),
    byMonth: Array.from(byMonth.values()).sort((a, b) => a.key.localeCompare(b.key)),
  };
}

export type StageRuleEvent =
  | "demo_booked"
  | "quote_created"
  | "buyer_accepted"
  | "order_paid";

const EVENT_STAGE_RULES: Record<
  StageRuleEvent,
  { fromStages: string[]; toStage: string; reason: string }
> = {
  demo_booked: {
    fromStages: ["discovery"],
    toStage: "demo_scheduled",
    reason: "Auto-rule: demo booked on calendar",
  },
  quote_created: {
    fromStages: ["discovery", "demo_scheduled"],
    toStage: "proposal",
    reason: "Auto-rule: commercial quote created",
  },
  buyer_accepted: {
    fromStages: ["proposal"],
    toStage: "negotiation",
    reason: "Auto-rule: buyer accepted quote",
  },
  order_paid: {
    fromStages: ["proposal", "negotiation"],
    toStage: "closed_won",
    reason: "Auto-rule: sales order paid in full",
  },
};

export function resolveRuleTargetStage(
  currentStageKey: string,
  event: StageRuleEvent,
): { toStage: string; reason: string } | null {
  const rule = EVENT_STAGE_RULES[event];
  if (!rule.fromStages.includes(currentStageKey)) return null;
  return { toStage: rule.toStage, reason: rule.reason };
}

export async function advanceOpportunityByRule(
  db: Database,
  audit: AuditService,
  input: { opportunityId: string; event: StageRuleEvent; actorId: string },
) {
  const [opp] = await db
    .select({ stageKey: opportunities.stageKey })
    .from(opportunities)
    .where(eq(opportunities.id, input.opportunityId))
    .limit(1);
  if (!opp) return null;
  const target = resolveRuleTargetStage(opp.stageKey, input.event);
  if (!target) return null;
  return moveOpportunityStage(db, audit, {
    opportunityId: input.opportunityId,
    toStageKey: target.toStage,
    reason: target.reason,
    actorId: input.actorId,
    actorType: "system",
  });
}

export async function reassignOpportunityOwner(
  db: Database,
  audit: AuditService,
  input: {
    opportunityId: string;
    toOwnerId: string;
    reason: string;
    actorId: string;
  },
) {
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 3) {
    throw new Error("A reason (at least 3 characters) is required to reassign owner.");
  }

  const res = await db.transaction(async (tx) => {
    const [opp] = await tx
      .select()
      .from(opportunities)
      .where(eq(opportunities.id, input.opportunityId))
      .limit(1);
    if (!opp) throw new Error("Opportunity not found");

    const [targetOwner] = await tx
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.id, input.toOwnerId))
      .limit(1);
    if (!targetOwner) throw new Error("Target owner not found");

    await tx
      .update(opportunities)
      .set({ ownerId: targetOwner.id, updatedAt: new Date() })
      .where(eq(opportunities.id, opp.id));

    await tx.insert(opportunityOwnerHistory).values({
      opportunityId: opp.id,
      fromOwnerId: opp.ownerId,
      toOwnerId: targetOwner.id,
      reason: cleanReason,
      changedBy: input.actorId,
    });

    await tx.insert(activities).values({
      accountId: opp.accountId,
      opportunityId: opp.id,
      type: "system",
      direction: "internal",
      summary: `Owner changed to ${targetOwner.name}`,
      body: cleanReason,
      actorType: "user",
      actorId: input.actorId,
    });

    return { ok: true, ownerId: targetOwner.id, ownerName: targetOwner.name };
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "opportunity.owner_changed",
    entityType: "opportunity",
    entityId: input.opportunityId,
    changes: { toOwnerId: res.ownerId, reason: cleanReason },
  });

  return res;
}

export async function getPipelineBoard(db: Database) {
  const [stages, rawOpps] = await Promise.all([
    listPipelineStages(db),
    listOpportunities(db, { limit: 200 }),
  ]);
  const now = new Date();
  const stageMap = new Map(stages.map((s) => [s.key, s]));

  const deals = rawOpps.map((o) => {
    const st = computeStalledFlag(
      {
        isWon: o.isWon,
        isLost: o.isLost,
        nextAction: o.nextAction,
        nextActionDueAt: o.nextActionDueAt,
        lastActivityAt: o.lastActivityAt,
      },
      now,
    );
    const stageDef = stageMap.get(o.stageKey);
    return {
      ...o,
      weightedPaise:
        o.isWon || o.isLost ? 0 : Math.round((o.amountPaise * o.probability) / 100),
      isStalled: st.isStalled,
      stalledReasons: st.reasons,
      allowedNextKeys: stageDef?.allowedNextKeys ?? [],
    };
  });

  const forecast = computeWeightedForecast(rawOpps);
  const stalledCount = deals.filter((d) => d.isStalled).length;
  const missingNextActionCount = deals.filter(
    (d) => !d.isWon && !d.isLost && (!d.nextAction || !d.nextAction.trim()),
  ).length;

  return {
    stages,
    deals,
    forecast,
    stalledCount,
    missingNextActionCount,
  };
}

export async function getUnifiedRevenueDashboard(db: Database) {
  const [
    leadRow,
    callRow,
    msgRow,
    convRow,
    demoRow,
    orderRow,
    poRow,
    pipeline,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(leads),
    db.select({ count: sql<number>`count(*)::int` }).from(voiceCalls),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(messages)
      .where(eq(messages.direction, "inbound")),
    db
      .select({
        escalated: sql<number>`count(*) filter (where ${conversations.status} = 'escalated')::int`,
        pending: sql<number>`count(*) filter (where ${conversations.status} = 'pending_approval')::int`,
      })
      .from(conversations),
    db
      .select({
        total: sql<number>`count(*)::int`,
        booked: sql<number>`count(*) filter (where ${demoBookings.status} = 'booked')::int`,
        completed: sql<number>`count(*) filter (where ${demoBookings.status} = 'completed')::int`,
        missed: sql<number>`count(*) filter (where ${demoBookings.status} = 'missed')::int`,
      })
      .from(demoBookings),
    db
      .select({
        count: sql<number>`count(*)::int`,
        orderedPaise: sql<number>`coalesce(sum(${salesOrders.totalPaise}), 0)::bigint`,
        collectedPaise: sql<number>`coalesce(sum(${salesOrders.paidPaise}), 0)::bigint`,
      })
      .from(salesOrders),
    db.select({ count: sql<number>`count(*)::int` }).from(buyerPos),
    getPipelineBoard(db),
  ]);

  const orderedPaise = Number(orderRow[0]?.orderedPaise ?? 0);
  const collectedPaise = Number(orderRow[0]?.collectedPaise ?? 0);

  return {
    leads: leadRow[0]?.count ?? 0,
    calls: callRow[0]?.count ?? 0,
    replies: msgRow[0]?.count ?? 0,
    escalatedConversations: convRow[0]?.escalated ?? 0,
    pendingApprovals: convRow[0]?.pending ?? 0,
    demos: {
      total: demoRow[0]?.total ?? 0,
      booked: demoRow[0]?.booked ?? 0,
      completed: demoRow[0]?.completed ?? 0,
      missed: demoRow[0]?.missed ?? 0,
    },
    orders: {
      salesOrders: orderRow[0]?.count ?? 0,
      buyerPos: poRow[0]?.count ?? 0,
    },
    revenue: {
      orderedPaise,
      collectedPaise,
      outstandingPaise: Math.max(0, orderedPaise - collectedPaise),
    },
    stalledDeals: pipeline.stalledCount,
    forecast: pipeline.forecast,
    stagesCount: pipelineStages ? pipeline.stages.length : 0,
  };
}
