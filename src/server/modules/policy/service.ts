import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import { policySettings } from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import { findActiveOptOut } from "@/server/modules/calls/service";

export const POLICY_DEFAULT_KEY = "default";

export type PolicyMode = "autonomous" | "copilot";
export type PolicyChannel = "call" | "email" | "whatsapp" | "web_chat" | "internal";
export type PolicyActionType =
  | "outbound_message"
  | "outbound_call"
  | "follow_up"
  | "send_quote"
  | "internal_note";

export interface PolicyConfig {
  key: string;
  mode: PolicyMode;
  businessHoursStart: string;
  businessHoursEnd: string;
  businessDays: number[];
  timezone: string;
  requireApprovalForExternal: boolean;
  updatedAt: string | null;
}

export const DEFAULT_POLICY_CONFIG: PolicyConfig = {
  key: POLICY_DEFAULT_KEY,
  mode: "autonomous",
  businessHoursStart: "09:00",
  businessHoursEnd: "18:00",
  businessDays: [1, 2, 3, 4, 5, 6], // Mon–Sat
  timezone: "Asia/Kolkata",
  requireApprovalForExternal: false,
  updatedAt: null,
};

export interface PolicyDecision {
  allowed: boolean;
  requiresApproval: boolean;
  reasons: string[];
  mode: PolicyMode;
  checkedAtUtc: string;
  localTimeDisplay: string;
  withinBusinessHours: boolean;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function formatIstTime(date: Date, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatPaiseInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

function parseMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isWithinBusinessHours(
  nowUtc: Date,
  config: Pick<
    PolicyConfig,
    "businessHoursStart" | "businessHoursEnd" | "businessDays" | "timezone"
  >,
): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: config.timezone || "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(nowUtc);

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourStr = parts.find((p) => p.type === "hour")?.value ?? "09";
  const minuteStr = parts.find((p) => p.type === "minute")?.value ?? "00";

  const day = WEEKDAY_MAP[weekdayStr] ?? 1;
  const hour = Number(hourStr) === 24 ? 0 : Number(hourStr);
  const currentMinutes = hour * 60 + Number(minuteStr);

  if (!config.businessDays.includes(day)) return false;

  const start = parseMinutes(config.businessHoursStart);
  const end = parseMinutes(config.businessHoursEnd);
  return currentMinutes >= start && currentMinutes < end;
}

export function evaluateOutboundPolicy(input: {
  policy: PolicyConfig;
  channel: PolicyChannel;
  actionType: PolicyActionType;
  optedOut: boolean;
  approved?: boolean;
  bypassBusinessHours?: boolean;
  nowUtc?: Date;
}): PolicyDecision {
  const nowUtc = input.nowUtc ?? new Date();
  const tz = input.policy.timezone || "Asia/Kolkata";
  const withinBusinessHours = isWithinBusinessHours(nowUtc, input.policy);
  const localTimeDisplay = formatIstTime(nowUtc, tz);

  if (input.actionType === "internal_note" || input.channel === "internal") {
    return {
      allowed: true,
      requiresApproval: false,
      reasons: [],
      mode: input.policy.mode,
      checkedAtUtc: nowUtc.toISOString(),
      localTimeDisplay,
      withinBusinessHours,
    };
  }

  const reasons: string[] = [];
  let requiresApproval = false;

  if (input.optedOut) {
    reasons.push("opt_out_active");
  }

  if (
    !input.bypassBusinessHours &&
    input.channel !== "web_chat" &&
    !withinBusinessHours
  ) {
    reasons.push("outside_business_hours");
  }

  const approvalNeeded =
    input.policy.mode === "copilot" || input.policy.requireApprovalForExternal;
  if (approvalNeeded && !input.approved) {
    requiresApproval = true;
    reasons.push("copilot_approval_required");
  }

  return {
    allowed: reasons.length === 0,
    requiresApproval,
    reasons,
    mode: input.policy.mode,
    checkedAtUtc: nowUtc.toISOString(),
    localTimeDisplay,
    withinBusinessHours,
  };
}

export async function getPolicySettings(db: Database): Promise<PolicyConfig> {
  const [row] = await db
    .select()
    .from(policySettings)
    .where(eq(policySettings.key, POLICY_DEFAULT_KEY))
    .limit(1);

  if (!row) return { ...DEFAULT_POLICY_CONFIG };

  return {
    key: row.key,
    mode: row.mode as PolicyMode,
    businessHoursStart: row.businessHoursStart,
    businessHoursEnd: row.businessHoursEnd,
    businessDays: row.businessDays,
    timezone: row.timezone,
    requireApprovalForExternal: row.requireApprovalForExternal,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function updatePolicySettings(
  db: Database,
  audit: AuditService,
  input: {
    mode: PolicyMode;
    businessHoursStart: string;
    businessHoursEnd: string;
    businessDays: number[];
    requireApprovalForExternal?: boolean;
    actorId: string;
  },
): Promise<PolicyConfig> {
  const [existing] = await db
    .select({ id: policySettings.id, mode: policySettings.mode })
    .from(policySettings)
    .where(eq(policySettings.key, POLICY_DEFAULT_KEY))
    .limit(1);

  const nextRequireApproval =
    input.requireApprovalForExternal ?? input.mode === "copilot";

  let savedId: string;
  let updatedAt: Date;

  if (existing) {
    const [updated] = await db
      .update(policySettings)
      .set({
        mode: input.mode,
        businessHoursStart: input.businessHoursStart,
        businessHoursEnd: input.businessHoursEnd,
        businessDays: input.businessDays,
        requireApprovalForExternal: nextRequireApproval,
        updatedBy: input.actorId,
        updatedAt: new Date(),
      })
      .where(eq(policySettings.id, existing.id))
      .returning({ id: policySettings.id, updatedAt: policySettings.updatedAt });
    savedId = updated!.id;
    updatedAt = updated!.updatedAt;
  } else {
    const [inserted] = await db
      .insert(policySettings)
      .values({
        key: POLICY_DEFAULT_KEY,
        mode: input.mode,
        businessHoursStart: input.businessHoursStart,
        businessHoursEnd: input.businessHoursEnd,
        businessDays: input.businessDays,
        timezone: "Asia/Kolkata",
        requireApprovalForExternal: nextRequireApproval,
        updatedBy: input.actorId,
      })
      .returning({ id: policySettings.id, updatedAt: policySettings.updatedAt });
    savedId = inserted!.id;
    updatedAt = inserted!.updatedAt;
  }

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "policy_settings.updated",
    entityType: "policy_settings",
    entityId: savedId,
    changes: {
      previousMode: existing?.mode ?? "autonomous",
      mode: input.mode,
      businessHoursStart: input.businessHoursStart,
      businessHoursEnd: input.businessHoursEnd,
      businessDays: input.businessDays,
      requireApprovalForExternal: nextRequireApproval,
    },
  });

  return {
    key: POLICY_DEFAULT_KEY,
    mode: input.mode,
    businessHoursStart: input.businessHoursStart,
    businessHoursEnd: input.businessHoursEnd,
    businessDays: input.businessDays,
    timezone: "Asia/Kolkata",
    requireApprovalForExternal: nextRequireApproval,
    updatedAt: updatedAt.toISOString(),
  };
}

export async function checkOutboundPolicy(
  db: Database,
  input: {
    channel: PolicyChannel;
    actionType: PolicyActionType;
    accountId?: string | null;
    contactName?: string | null;
    phoneE164?: string | null;
    approved?: boolean;
    bypassBusinessHours?: boolean;
    nowUtc?: Date;
  },
): Promise<PolicyDecision> {
  const [policy, optOut] = await Promise.all([
    getPolicySettings(db),
    findActiveOptOut(db, {
      accountId: input.accountId,
      contactName: input.contactName,
      phoneE164: input.phoneE164,
    }),
  ]);

  return evaluateOutboundPolicy({
    policy,
    channel: input.channel,
    actionType: input.actionType,
    optedOut: Boolean(optOut),
    approved: input.approved,
    bypassBusinessHours: input.bypassBusinessHours,
    nowUtc: input.nowUtc,
  });
}
