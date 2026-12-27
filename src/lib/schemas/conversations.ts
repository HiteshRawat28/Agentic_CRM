import { z } from "zod";

export const createConversationSchema = z.object({
  accountId: z.uuid().optional().nullable(),
  contactId: z.uuid().optional().nullable(),
  opportunityId: z.uuid().optional().nullable(),
  channel: z.enum(["email", "whatsapp", "web_chat"]),
  subject: z.string().trim().max(200).optional().nullable(),
  participantName: z.string().trim().min(2, "Participant name is required").max(120),
  participantAddress: z.string().trim().max(200).optional().nullable(),
});

export const inboundMessageSchema = z.object({
  body: z.string().trim().min(1, "Message body is required").max(4000),
  senderName: z.string().trim().max(120).optional().nullable(),
  idempotencyKey: z.string().trim().max(160).optional().nullable(),
  receivedAt: z.string().optional().nullable(),
});

export const conversationReplySchema = z.object({
  kind: z.enum(["reply", "note"]).default("reply"),
  messageKind: z.enum(["free_form", "template"]).default("free_form"),
  body: z.string().trim().min(1, "Message text is required").max(4000),
  idempotencyKey: z.string().trim().max(160).optional().nullable(),
  bypassBusinessHours: z.boolean().optional(),
});

export const reviewMessageSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  bypassBusinessHours: z.boolean().optional(),
});

export const publicChatPostSchema = z.object({
  body: z.string().trim().min(1, "Enter a message").max(2000),
});
