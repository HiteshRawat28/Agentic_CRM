import { z } from "zod";

export const policyUpdateSchema = z.object({
  mode: z.enum(["autonomous", "copilot"]),
  businessHoursStart: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Use HH:MM format (e.g. 09:00)"),
  businessHoursEnd: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Use HH:MM format (e.g. 18:00)"),
  businessDays: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Select at least one business day"),
  requireApprovalForExternal: z.boolean().optional(),
});

export const createOpportunitySchema = z
  .object({
    accountId: z.uuid().optional(),
    leadId: z.uuid().optional().nullable(),
    title: z
      .string()
      .trim()
      .min(3, "Deal title must be at least 3 characters")
      .max(160),
    amountRupees: z
      .number()
      .finite()
      .min(0, "Amount cannot be negative")
      .max(50_000_000)
      .optional(),
    amountPaise: z.number().int().min(0).optional(),
    region: z.string().trim().max(80).optional().nullable(),
    expectedCloseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .nullable(),
    nextAction: z.string().trim().max(240).optional().nullable(),
    nextActionDueAt: z.string().optional().nullable(),
  })
  .refine((d) => Boolean(d.leadId || d.accountId), {
    message: "Select a lead or account",
  });

export const moveStageSchema = z.object({
  toStageKey: z.string().trim().min(1).max(60),
  reason: z
    .string()
    .trim()
    .min(3, "Reason is required (at least 3 characters)")
    .max(500),
  nextAction: z.string().trim().max(240).optional().nullable(),
  nextActionDueAt: z.string().optional().nullable(),
});

export const createActivitySchema = z.object({
  opportunityId: z.uuid().optional().nullable(),
  contactId: z.uuid().optional().nullable(),
  type: z
    .enum(["note", "call", "email", "whatsapp", "web_chat", "demo", "other"])
    .transform((v) => (v === "other" ? "note" : v))
    .default("note"),
  summary: z.string().trim().min(2, "Summary is required").max(200),
  body: z.string().trim().max(4000).optional().nullable(),
});

export const createTaskSchema = z.object({
  accountId: z.uuid().optional().nullable(),
  opportunityId: z.uuid().optional().nullable(),
  taskType: z
    .enum([
      "follow_up",
      "callback",
      "reminder",
      "demo_prep",
      "renewal",
      "expansion",
      "approval",
      "other",
    ])
    .default("follow_up"),
  title: z.string().trim().min(2, "Task title is required").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  dueAt: z.string().min(1, "Due date/time is required"),
});

export const updateTaskStatusSchema = z.object({
  status: z.enum(["completed", "cancelled"]),
});
