import { z } from "zod";

export const bookDemoSchema = z.object({
  accountId: z.uuid("Select an account"),
  opportunityId: z.uuid().optional().nullable(),
  hostKey: z.enum(["demo-host-1", "demo-host-2"]),
  slotStartUtc: z.string().min(1, "Pick a slot"),
  meetingTitle: z.string().trim().min(3, "Enter a meeting title").max(160),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const demoActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reschedule"),
    newHostKey: z.enum(["demo-host-1", "demo-host-2"]),
    newSlotStartUtc: z.string().min(1),
  }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("complete") }),
  z.object({ action: z.literal("missed") }),
]);
