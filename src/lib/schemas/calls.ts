import { z } from "zod";
import { VOICE_INSIGHT_CATEGORIES } from "@/server/modules/calls/config";

export const callTokenRequestSchema = z.object({
  accountId: z.uuid("Select a valid account"),
  contactName: z
    .string()
    .trim()
    .min(2, "Enter a fictional contact name (at least 2 characters)")
    .max(120, "Contact name must be at most 120 characters"),
});

export const callSettingsUpdateSchema = z
  .object({
    systemPrompt: z
      .string()
      .trim()
      .min(20, "System prompt must be at least 20 characters")
      .max(6000, "System prompt must be at most 6000 characters")
      .optional(),
    reset: z.boolean().optional(),
  })
  .refine((data) => data.reset === true || Boolean(data.systemPrompt), {
    message: "Provide systemPrompt or set reset: true",
  });

export const transcriptTurnSchema = z.object({
  speaker: z.enum(["user", "assistant", "system"]),
  text: z.string().trim().min(1).max(4000),
  sequence: z.number().int().min(0).max(10_000),
});

export const callCompleteRequestSchema = z.object({
  transcript: z.array(transcriptTurnSchema).max(500).default([]),
  summary: z.string().trim().max(2000).optional().nullable(),
  endedReason: z.string().trim().max(300).optional().nullable(),
  status: z
    .enum(["completed", "failed", "opted_out", "transfer_requested"])
    .optional(),
});

export const callToolRequestSchema = z.discriminatedUnion("toolName", [
  z.object({
    toolName: z.literal("saveInsight"),
    args: z.object({
      category: z.enum(VOICE_INSIGHT_CATEGORIES).catch("other"),
      note: z.string().trim().min(1, "Insight note is required").max(1000),
    }),
  }),
  z.object({
    toolName: z.literal("requestTransfer"),
    args: z.object({
      reason: z.string().trim().max(500).default("Caller requested a human"),
    }),
  }),
  z.object({
    toolName: z.literal("recordOptOut"),
    args: z.object({
      reason: z
        .string()
        .trim()
        .max(500)
        .default("Caller asked not to be called again"),
    }),
  }),
  z.object({
    toolName: z.literal("endCall"),
    args: z.object({
      reason: z.string().trim().max(300).default("Call ended"),
      summary: z.string().trim().max(2000).default("Call ended by assistant."),
    }),
  }),
]);

export type CallTokenRequest = z.infer<typeof callTokenRequestSchema>;
export type CallSettingsUpdate = z.infer<typeof callSettingsUpdateSchema>;
export type CallCompleteRequest = z.infer<typeof callCompleteRequestSchema>;
export type CallToolRequest = z.infer<typeof callToolRequestSchema>;
