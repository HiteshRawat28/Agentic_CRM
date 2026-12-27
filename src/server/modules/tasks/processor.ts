import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db";
import { taskDeliveries, tasks } from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import { claimDueTasks, createActivity } from "@/server/modules/core/service";
import { checkOutboundPolicy } from "@/server/modules/policy/service";

const STOP_ON_OPT_OUT_TYPES = [
  "follow_up",
  "callback",
  "reminder",
  "demo_prep",
  "renewal",
  "expansion",
];

/**
 * Stop condition: opt-out cancels all pending/queued follow-up/callback/reminder tasks for the account.
 */
export async function cancelPendingTasksForOptOut(
  db: Database,
  audit: AuditService,
  input: { accountId: string; reason: string; actorId?: string | null },
): Promise<number> {
  const cancelled = await db
    .update(tasks)
    .set({
      status: "cancelled",
      lastError: `Stopped by opt-out: ${input.reason}`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(tasks.accountId, input.accountId),
        inArray(tasks.taskType, STOP_ON_OPT_OUT_TYPES),
        inArray(tasks.status, ["pending", "queued"]),
      ),
    )
    .returning({ id: tasks.id });

  if (cancelled.length > 0 && input.actorId) {
    await audit.record({
      actorType: "system",
      actorId: input.actorId,
      action: "tasks.cancelled_opt_out",
      entityType: "account",
      entityId: input.accountId,
      changes: { count: cancelled.length, reason: input.reason },
    });
  }

  return cancelled.length;
}

export interface ProcessTasksResult {
  claimed: number;
  sent: number;
  skippedDuplicate: number;
  cancelledOptOut: number;
  deferredPolicy: number;
}

/**
 * Processes due tasks claimed via FOR UPDATE SKIP LOCKED.
 * Idempotent: running the processor twice sends at most once per task via task_deliveries unique key.
 */
export async function processDueTasksBatch(
  db: Database,
  audit: AuditService,
  input: {
    workerId: string;
    limit?: number;
    bypassBusinessHours?: boolean;
    nowUtc?: Date;
    actorId?: string | null;
  },
): Promise<ProcessTasksResult> {
  const now = input.nowUtc ?? new Date();
  const claimedRows = await claimDueTasks(db, {
    workerId: input.workerId,
    limit: input.limit ?? 20,
    now,
  });

  const stats: ProcessTasksResult = {
    claimed: claimedRows.length,
    sent: 0,
    skippedDuplicate: 0,
    cancelledOptOut: 0,
    deferredPolicy: 0,
  };

  for (const row of claimedRows) {
    const deliveryKey = `task_exec_${row.id}`;
    const [existingDelivery] = await db
      .select({ id: taskDeliveries.id })
      .from(taskDeliveries)
      .where(eq(taskDeliveries.idempotencyKey, deliveryKey))
      .limit(1);

    if (existingDelivery) {
      await db
        .update(tasks)
        .set({ status: "completed", completedAt: now, updatedAt: now })
        .where(eq(tasks.id, row.id));
      stats.skippedDuplicate += 1;
      continue;
    }

    const isExternalFollowUp =
      row.task_type === "follow_up" ||
      row.task_type === "callback" ||
      row.task_type === "reminder";

    if (isExternalFollowUp) {
      const policy = await checkOutboundPolicy(db, {
        channel: row.task_type === "callback" ? "call" : "email",
        actionType: "follow_up",
        accountId: row.account_id,
        bypassBusinessHours: input.bypassBusinessHours,
        nowUtc: now,
      });

      if (policy.reasons.includes("opt_out_active")) {
        await db.insert(taskDeliveries).values({
          taskId: row.id,
          idempotencyKey: deliveryKey,
          channel: "internal_reminder",
          status: "cancelled_opt_out",
          detail: "Stopped due to active opt-out.",
        }).onConflictDoNothing();

        await db
          .update(tasks)
          .set({
            status: "cancelled",
            lastError: "Cancelled: opt-out active",
            updatedAt: now,
          })
          .where(eq(tasks.id, row.id));

        if (row.account_id) {
          await cancelPendingTasksForOptOut(db, audit, {
            accountId: row.account_id,
            reason: "Active opt-out detected during task run",
            actorId: input.actorId,
          });
        }
        stats.cancelledOptOut += 1;
        continue;
      }

      if (!policy.allowed) {
        await db
          .update(tasks)
          .set({
            status: "pending",
            lockedAt: null,
            lockedBy: null,
            lastError: `Deferred by policy: ${policy.reasons.join(", ")}`,
            updatedAt: now,
          })
          .where(eq(tasks.id, row.id));
        stats.deferredPolicy += 1;
        continue;
      }
    }

    const [insertedDelivery] = await db
      .insert(taskDeliveries)
      .values({
        taskId: row.id,
        idempotencyKey: deliveryKey,
        channel: isExternalFollowUp ? "mock_email" : "internal_reminder",
        status: isExternalFollowUp ? "mock_sent" : "completed",
        detail: isExternalFollowUp
          ? "MOCK follow-up dispatched (no real email/message sent)."
          : "Internal reminder processed.",
      })
      .onConflictDoNothing()
      .returning({ id: taskDeliveries.id });

    await db
      .update(tasks)
      .set({
        status: "completed",
        completedAt: now,
        lockedAt: null,
        lockedBy: null,
        lastError: null,
        updatedAt: now,
      })
      .where(eq(tasks.id, row.id));

    if (!insertedDelivery) {
      stats.skippedDuplicate += 1;
      continue;
    }

    if (row.account_id) {
      await createActivity(db, {
        accountId: row.account_id,
        opportunityId: row.opportunity_id,
        contactId: row.contact_id,
        type: "task",
        direction: isExternalFollowUp ? "outbound" : "internal",
        summary: `Task processed${isExternalFollowUp ? " (MOCK)" : ""}: ${row.title}`,
        body: isExternalFollowUp
          ? "Dispatched via mock adapter with idempotency guarantee."
          : null,
        metadata: { taskId: row.id, taskType: row.task_type },
        actorType: "system",
      });
    }

    stats.sent += 1;
  }

  return stats;
}
