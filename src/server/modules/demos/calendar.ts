import { and, desc, eq, gte, inArray } from "drizzle-orm";
import type { Database } from "@/db";
import { accounts, demoBookings, tasks } from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import { createActivity, createTaskRecord } from "@/server/modules/core/service";

export class DemoError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "SLOT_TAKEN" | "INVALID_STATE" | "VALIDATION_FAILED",
    message: string,
  ) {
    super(message);
    this.name = "DemoError";
  }
}

export const SAMPLE_DEMO_HOSTS = [
  { key: "demo-host-1", name: "Sample Host A (Solutions Eng)" },
  { key: "demo-host-2", name: "Sample Host B (Plant Specialist)" },
] as const;

const SLOT_HOURS_IST = [10, 11, 14, 15, 17]; // 45-minute mock slots Mon–Sat

export function generateSampleSlots(fromDate: Date = new Date(), daysAhead = 7) {
  const slots: Array<{
    hostKey: string;
    hostName: string;
    slotStartUtc: string;
    slotEndUtc: string;
    labelIst: string;
  }> = [];

  for (let dayOffset = 0; dayOffset < daysAhead; dayOffset++) {
    const base = new Date(fromDate.getTime() + dayOffset * 24 * 60 * 60 * 1000);
    // Shift to IST (+05:30) date parts
    const istDateStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(base);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
    }).format(base);
    if (weekday === "Sun") continue;

    for (const hour of SLOT_HOURS_IST) {
      const start = new Date(`${istDateStr}T${String(hour).padStart(2, "0")}:00:00+05:30`);
      if (start.getTime() <= fromDate.getTime() - 10 * 60 * 1000) continue;
      const end = new Date(start.getTime() + 45 * 60 * 1000);
      const labelIst = `${new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(start)} IST`;

      for (const host of SAMPLE_DEMO_HOSTS) {
        slots.push({
          hostKey: host.key,
          hostName: host.name,
          slotStartUtc: start.toISOString(),
          slotEndUtc: end.toISOString(),
          labelIst,
        });
      }
    }
  }

  return slots;
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const obj = err as { code?: string; cause?: { code?: string } };
  return obj.code === "23505" || obj.cause?.code === "23505";
}

export async function listDemoBookings(db: Database) {
  const rows = await db
    .select({
      id: demoBookings.id,
      accountId: demoBookings.accountId,
      accountName: accounts.displayName,
      opportunityId: demoBookings.opportunityId,
      hostKey: demoBookings.hostKey,
      hostName: demoBookings.hostName,
      slotStartUtc: demoBookings.slotStartUtc,
      slotEndUtc: demoBookings.slotEndUtc,
      status: demoBookings.status,
      meetingTitle: demoBookings.meetingTitle,
      mockMeetingUrl: demoBookings.mockMeetingUrl,
      notes: demoBookings.notes,
      followUpTaskId: demoBookings.followUpTaskId,
      createdAt: demoBookings.createdAt,
    })
    .from(demoBookings)
    .innerJoin(accounts, eq(demoBookings.accountId, accounts.id))
    .orderBy(desc(demoBookings.slotStartUtc))
    .limit(100);

  return rows.map((r) => ({
    ...r,
    slotStartUtc: r.slotStartUtc.toISOString(),
    slotEndUtc: r.slotEndUtc.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getAvailableDemoSlots(db: Database) {
  const now = new Date();
  const generated = generateSampleSlots(now, 7);
  const booked = await db
    .select({
      hostKey: demoBookings.hostKey,
      slotStartUtc: demoBookings.slotStartUtc,
    })
    .from(demoBookings)
    .where(and(eq(demoBookings.status, "booked"), gte(demoBookings.slotStartUtc, now)));

  const taken = new Set(
    booked.map((b) => `${b.hostKey}::${b.slotStartUtc.toISOString()}`),
  );

  return generated.map((s) => ({
    ...s,
    booked: taken.has(`${s.hostKey}::${s.slotStartUtc}`),
  }));
}

export async function bookDemoSlot(
  db: Database,
  audit: AuditService,
  input: {
    accountId: string;
    opportunityId?: string | null;
    hostKey: string;
    slotStartUtc: Date;
    meetingTitle: string;
    notes?: string | null;
    actorId: string;
  },
) {
  const host = SAMPLE_DEMO_HOSTS.find((h) => h.key === input.hostKey);
  if (!host) throw new DemoError("VALIDATION_FAILED", "Invalid demo host.");
  if (Number.isNaN(input.slotStartUtc.getTime())) {
    throw new DemoError("VALIDATION_FAILED", "Invalid slot start time.");
  }

  const slotEndUtc = new Date(input.slotStartUtc.getTime() + 45 * 60 * 1000);
  const mockUrl = `https://demo-calendar.invalid/oswar-mock/${host.key}/${input.slotStartUtc.getTime()}`;

  let inserted;
  try {
    const [row] = await db
      .insert(demoBookings)
      .values({
        accountId: input.accountId,
        opportunityId: input.opportunityId ?? null,
        hostKey: host.key,
        hostName: host.name,
        slotStartUtc: input.slotStartUtc,
        slotEndUtc,
        status: "booked",
        meetingTitle: input.meetingTitle.trim(),
        mockMeetingUrl: mockUrl,
        notes: input.notes?.trim() || null,
        createdBy: input.actorId,
      })
      .returning();
    inserted = row!;
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new DemoError(
        "SLOT_TAKEN",
        "This demo slot is already booked. Pick another slot or host.",
      );
    }
    throw error;
  }

  // Schedule a reminder task 1h before the demo.
  await createTaskRecord(db, audit, {
    accountId: input.accountId,
    opportunityId: input.opportunityId ?? null,
    taskType: "demo_prep",
    title: `Demo reminder: ${input.meetingTitle.trim()}`,
    description: `Mock calendar booking (${host.name}).`,
    dueAt: new Date(input.slotStartUtc.getTime() - 60 * 60 * 1000),
    idempotencyKey: `demo_prep_${inserted.id}`,
    actorId: input.actorId,
  });

  await createActivity(db, {
    accountId: input.accountId,
    opportunityId: input.opportunityId ?? null,
    type: "demo",
    direction: "outbound",
    summary: `Demo booked (MOCK): ${input.meetingTitle.trim()}`,
    body: `Host: ${host.name}. Slot UTC: ${input.slotStartUtc.toISOString()}.`,
    metadata: { bookingId: inserted.id, isMock: true },
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "demo.booked",
    entityType: "demo_booking",
    entityId: inserted.id,
    changes: { hostKey: host.key, slotStartUtc: input.slotStartUtc.toISOString() },
  });

  return {
    ...inserted,
    slotStartUtc: inserted.slotStartUtc.toISOString(),
    slotEndUtc: inserted.slotEndUtc.toISOString(),
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function rescheduleDemoSlot(
  db: Database,
  audit: AuditService,
  input: {
    bookingId: string;
    newHostKey: string;
    newSlotStartUtc: Date;
    actorId: string;
  },
) {
  const host = SAMPLE_DEMO_HOSTS.find((h) => h.key === input.newHostKey);
  if (!host) throw new DemoError("VALIDATION_FAILED", "Invalid demo host.");
  const newEndUtc = new Date(input.newSlotStartUtc.getTime() + 45 * 60 * 1000);

  let next;
  try {
    next = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(demoBookings)
        .where(eq(demoBookings.id, input.bookingId))
        .limit(1);
      if (!existing) throw new DemoError("NOT_FOUND", "Booking not found.");
      if (existing.status !== "booked") {
        throw new DemoError("INVALID_STATE", "Only booked demos can be rescheduled.");
      }

      await tx
        .update(demoBookings)
        .set({ status: "rescheduled", updatedAt: new Date() })
        .where(eq(demoBookings.id, existing.id));

      const [created] = await tx
        .insert(demoBookings)
        .values({
          accountId: existing.accountId,
          opportunityId: existing.opportunityId,
          contactId: existing.contactId,
          hostKey: host.key,
          hostName: host.name,
          slotStartUtc: input.newSlotStartUtc,
          slotEndUtc: newEndUtc,
          status: "booked",
          meetingTitle: existing.meetingTitle,
          mockMeetingUrl: `https://demo-calendar.invalid/oswar-mock/${host.key}/${input.newSlotStartUtc.getTime()}`,
          rescheduledFromId: existing.id,
          notes: existing.notes,
          createdBy: input.actorId,
        })
        .returning();

      return { prev: existing, created: created! };
    });
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new DemoError("SLOT_TAKEN", "Target demo slot is already booked.");
    }
    throw error;
  }

  await createActivity(db, {
    accountId: next.prev.accountId,
    opportunityId: next.prev.opportunityId,
    type: "demo",
    direction: "outbound",
    summary: `Demo rescheduled (MOCK): ${next.prev.meetingTitle}`,
    body: `New slot UTC: ${input.newSlotStartUtc.toISOString()} (${host.name}).`,
    metadata: { prevId: next.prev.id, bookingId: next.created.id },
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "demo.rescheduled",
    entityType: "demo_booking",
    entityId: next.created.id,
    changes: { fromBookingId: next.prev.id, slotStartUtc: input.newSlotStartUtc.toISOString() },
  });

  return next.created;
}

export async function updateDemoStatus(
  db: Database,
  audit: AuditService,
  input: {
    bookingId: string;
    action: "cancel" | "complete" | "missed";
    actorId: string;
  },
) {
  const [existing] = await db
    .select()
    .from(demoBookings)
    .where(eq(demoBookings.id, input.bookingId))
    .limit(1);
  if (!existing) throw new DemoError("NOT_FOUND", "Booking not found.");
  if (existing.status !== "booked") {
    throw new DemoError("INVALID_STATE", `Booking is already ${existing.status}.`);
  }

  const nextStatus =
    input.action === "cancel"
      ? "cancelled"
      : input.action === "complete"
        ? "completed"
        : "missed";

  let followUpTaskId: string | null = null;
  if (nextStatus === "missed") {
    const fu = await createTaskRecord(db, audit, {
      accountId: existing.accountId,
      opportunityId: existing.opportunityId,
      taskType: "follow_up",
      title: `Missed demo follow-up: ${existing.meetingTitle}`,
      description: `Demo scheduled for ${existing.slotStartUtc.toISOString()} was marked missed. Reach out to reschedule.`,
      dueAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      idempotencyKey: `missed_demo_followup_${existing.id}`,
      actorId: input.actorId,
    });
    followUpTaskId = fu?.id ?? null;
  }

  if (nextStatus === "cancelled") {
    await db
      .update(tasks)
      .set({
        status: "cancelled",
        lastError: "Cancelled: demo was cancelled",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tasks.idempotencyKey, `demo_prep_${existing.id}`),
          inArray(tasks.status, ["pending", "queued"]),
        ),
      );
  }

  await db
    .update(demoBookings)
    .set({
      status: nextStatus,
      followUpTaskId: followUpTaskId ?? existing.followUpTaskId,
      updatedAt: new Date(),
    })
    .where(eq(demoBookings.id, existing.id));

  await createActivity(db, {
    accountId: existing.accountId,
    opportunityId: existing.opportunityId,
    type: "demo",
    direction: "internal",
    summary: `Demo marked ${nextStatus}: ${existing.meetingTitle}`,
    body: followUpTaskId ? "Follow-up task created automatically." : null,
    metadata: { bookingId: existing.id, status: nextStatus, followUpTaskId },
    actorType: "user",
    actorId: input.actorId,
  });

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: `demo.${nextStatus}`,
    entityType: "demo_booking",
    entityId: existing.id,
    changes: { status: nextStatus, followUpTaskId },
  });

  return { id: existing.id, status: nextStatus, followUpTaskId };
}
