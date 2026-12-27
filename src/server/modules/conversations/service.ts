import crypto from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  conversations,
  messages,
  voiceOptOuts,
} from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import { normalizeContactName } from "@/server/modules/calls/config";
import { createActivity, createTaskRecord } from "@/server/modules/core/service";
import { checkOutboundPolicy } from "@/server/modules/policy/service";
import { cancelPendingTasksForOptOut } from "@/server/modules/tasks/processor";
import { sendViaMockEmail, sendViaMockWhatsapp } from "./adapters";
import { generateConversationAiDraft } from "./ai";
import {
  detectOptOut,
  detectUnsupportedProductQuestion,
  generateChatToken,
  hashChatToken,
  isWhatsappFreeFormAllowed,
  MAX_PUBLIC_CHAT_LENGTH,
} from "./guards";

export type ConversationErrorCode =
  | "NOT_FOUND"
  | "VALIDATION_FAILED"
  | "OPTED_OUT"
  | "WHATSAPP_WINDOW_EXPIRED"
  | "INVALID_STATE"
  | "TOKEN_EXPIRED"
  | "AI_ERROR";

export class ConversationError extends Error {
  constructor(
    public readonly code: ConversationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ConversationError";
  }
}

export async function createConversation(
  db: Database,
  audit: AuditService,
  input: {
    accountId?: string | null;
    contactId?: string | null;
    opportunityId?: string | null;
    channel: "email" | "whatsapp" | "web_chat";
    subject?: string | null;
    participantName: string;
    participantAddress?: string | null;
    actorId: string;
  },
) {
  const [inserted] = await db
    .insert(conversations)
    .values({
      accountId: input.accountId ?? null,
      contactId: input.contactId ?? null,
      opportunityId: input.opportunityId ?? null,
      channel: input.channel,
      status: "open",
      subject: input.subject?.trim() || null,
      participantName: input.participantName.trim(),
      participantAddress: input.participantAddress?.trim() || null,
      isMock: true,
    })
    .returning();

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "conversation.created",
    entityType: "conversation",
    entityId: inserted!.id,
    changes: { channel: input.channel, accountId: input.accountId ?? null },
  });

  return inserted!;
}

export async function listConversations(
  db: Database,
  filters?: {
    channel?: string;
    status?: string;
    q?: string;
    limit?: number;
  },
) {
  const conditions = [];
  if (filters?.channel) conditions.push(eq(conversations.channel, filters.channel));
  if (filters?.status) conditions.push(eq(conversations.status, filters.status));

  const query = filters?.q?.trim();
  if (query) {
    const pattern = `%${query}%`;
    const matchingMsgs = await db
      .select({ conversationId: messages.conversationId })
      .from(messages)
      .where(ilike(messages.body, pattern))
      .limit(100);
    const idsFromMsgs = Array.from(
      new Set(matchingMsgs.map((m) => m.conversationId)),
    );
    const searchConds = [
      ilike(conversations.subject, pattern),
      ilike(conversations.participantName, pattern),
      ilike(conversations.participantAddress, pattern),
      ilike(accounts.displayName, pattern),
    ];
    if (idsFromMsgs.length > 0) {
      searchConds.push(inArray(conversations.id, idsFromMsgs));
    }
    conditions.push(or(...searchConds));
  }

  const rows = await db
    .select({
      id: conversations.id,
      accountId: conversations.accountId,
      accountName: accounts.displayName,
      channel: conversations.channel,
      status: conversations.status,
      subject: conversations.subject,
      participantName: conversations.participantName,
      participantAddress: conversations.participantAddress,
      lastCustomerMessageAt: conversations.lastCustomerMessageAt,
      lastMessageAt: conversations.lastMessageAt,
      escalationReason: conversations.escalationReason,
      isMock: conversations.isMock,
      createdAt: conversations.createdAt,
    })
    .from(conversations)
    .leftJoin(accounts, eq(conversations.accountId, accounts.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(conversations.lastMessageAt))
    .limit(Math.min(Math.max(filters?.limit ?? 100, 1), 200));

  if (rows.length === 0) return [];

  const convIds = rows.map((r) => r.id);
  const counts = await db
    .select({
      conversationId: messages.conversationId,
      count: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) filter (where ${messages.approvalStatus} = 'pending_approval')::int`,
    })
    .from(messages)
    .where(inArray(messages.conversationId, convIds))
    .groupBy(messages.conversationId);

  const countMap = new Map(counts.map((c) => [c.conversationId, c]));

  return rows.map((r) => ({
    ...r,
    lastCustomerMessageAt: r.lastCustomerMessageAt?.toISOString() ?? null,
    lastMessageAt: r.lastMessageAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
    messageCount: countMap.get(r.id)?.count ?? 0,
    pendingApprovalCount: countMap.get(r.id)?.pending ?? 0,
  }));
}

export async function getConversationDetail(
  db: Database,
  conversationId: string,
) {
  const [conv] = await db
    .select({
      id: conversations.id,
      accountId: conversations.accountId,
      accountName: accounts.displayName,
      contactId: conversations.contactId,
      opportunityId: conversations.opportunityId,
      channel: conversations.channel,
      status: conversations.status,
      subject: conversations.subject,
      participantName: conversations.participantName,
      participantAddress: conversations.participantAddress,
      lastCustomerMessageAt: conversations.lastCustomerMessageAt,
      lastMessageAt: conversations.lastMessageAt,
      aiSummary: conversations.aiSummary,
      aiObjections: conversations.aiObjections,
      aiDraftReply: conversations.aiDraftReply,
      aiProviderUsed: conversations.aiProviderUsed,
      escalationReason: conversations.escalationReason,
      hasPublicToken: sql<boolean>`${conversations.publicTokenHash} IS NOT NULL`,
      publicTokenExpiresAt: conversations.publicTokenExpiresAt,
      isMock: conversations.isMock,
      createdAt: conversations.createdAt,
    })
    .from(conversations)
    .leftJoin(accounts, eq(conversations.accountId, accounts.id))
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!conv) return null;

  const msgRows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conv.id))
    .orderBy(asc(messages.createdAt));

  return {
    conversation: {
      ...conv,
      lastCustomerMessageAt: conv.lastCustomerMessageAt?.toISOString() ?? null,
      lastMessageAt: conv.lastMessageAt.toISOString(),
      publicTokenExpiresAt: conv.publicTokenExpiresAt?.toISOString() ?? null,
      createdAt: conv.createdAt.toISOString(),
      whatsappWindowOpen:
        conv.channel === "whatsapp"
          ? isWhatsappFreeFormAllowed(conv.lastCustomerMessageAt)
          : null,
    },
    messages: msgRows.map((m) => ({
      ...m,
      approvedAt: m.approvedAt?.toISOString() ?? null,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    })),
  };
}

export async function ingestInboundMessage(
  db: Database,
  audit: AuditService,
  input: {
    conversationId: string;
    body: string;
    senderName?: string | null;
    idempotencyKey?: string | null;
    receivedAt?: Date;
    actorId?: string | null;
  },
) {
  const [conv] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  if (!conv) throw new ConversationError("NOT_FOUND", "Conversation not found");

  const key =
    input.idempotencyKey?.trim() ||
    `in_${conv.id}_${crypto.createHash("sha256").update(input.body.trim()).digest("hex").slice(0, 16)}_${Date.now()}`;

  const [existing] = await db
    .select()
    .from(messages)
    .where(eq(messages.idempotencyKey, key))
    .limit(1);

  if (existing) {
    return { duplicate: true, message: existing, optedOut: false, escalated: false };
  }

  const receivedAt = input.receivedAt ?? new Date();
  const provider =
    conv.channel === "email"
      ? "mock_email"
      : conv.channel === "whatsapp"
        ? "mock_whatsapp"
        : "web_chat";

  const [inserted] = await db
    .insert(messages)
    .values({
      conversationId: conv.id,
      direction: "inbound",
      channel: conv.channel,
      messageKind: "free_form",
      senderType: "customer",
      senderName: input.senderName?.trim() || conv.participantName || "Customer",
      body: input.body.trim(),
      approvalStatus: "not_required",
      deliveryStatus: "received",
      provider,
      idempotencyKey: key,
      isMock: conv.channel !== "web_chat",
      createdAt: receivedAt,
      updatedAt: receivedAt,
    })
    .onConflictDoNothing()
    .returning();

  if (!inserted) {
    const [raceExisting] = await db
      .select()
      .from(messages)
      .where(eq(messages.idempotencyKey, key))
      .limit(1);
    return { duplicate: true, message: raceExisting!, optedOut: false, escalated: false };
  }

  const optOutCheck = detectOptOut(input.body);
  const escCheck = detectUnsupportedProductQuestion(input.body);

  let nextStatus = conv.status;
  let escalationReason = conv.escalationReason;

  if (optOutCheck.optedOut) {
    nextStatus = "opted_out";
    const phone =
      conv.channel === "whatsapp" && conv.participantAddress?.startsWith("+")
        ? conv.participantAddress
        : null;
    if (phone || (conv.accountId && conv.participantName)) {
      await db.insert(voiceOptOuts).values({
        accountId: conv.accountId ?? null,
        contactNameNormalized: conv.participantName
          ? normalizeContactName(conv.participantName)
          : null,
        phoneE164: phone,
        channel: "all",
        reason: `Auto-detected opt-out in ${conv.channel}: "${optOutCheck.matched}"`,
      });
    }
    if (conv.accountId) {
      await cancelPendingTasksForOptOut(db, audit, {
        accountId: conv.accountId,
        reason: `Inbound ${conv.channel} opt-out: "${optOutCheck.matched}"`,
        actorId: input.actorId,
      });
    }
    if (input.actorId) {
      await audit.record({
        actorType: "system",
        actorId: input.actorId,
        action: "conversation.opt_out_detected",
        entityType: "conversation",
        entityId: conv.id,
        changes: { matched: optOutCheck.matched },
      });
    }
  } else if (escCheck.escalate) {
    nextStatus = "escalated";
    escalationReason = escCheck.reason;
    if (input.actorId) {
      await createTaskRecord(db, audit, {
        accountId: conv.accountId,
        opportunityId: conv.opportunityId,
        contactId: conv.contactId,
        taskType: "approval",
        title: `Escalated ${conv.channel}: ${conv.participantName ?? "Customer"}`,
        description: escCheck.reason,
        dueAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
        idempotencyKey: `esc_${inserted.id}`,
        actorId: input.actorId,
      });
    }
  }

  await db
    .update(conversations)
    .set({
      status: nextStatus,
      escalationReason,
      lastCustomerMessageAt: receivedAt,
      lastMessageAt: receivedAt,
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conv.id));

  if (conv.accountId) {
    await createActivity(db, {
      accountId: conv.accountId,
      opportunityId: conv.opportunityId,
      contactId: conv.contactId,
      type: conv.channel as "email" | "whatsapp" | "web_chat",
      direction: "inbound",
      summary: `Inbound ${conv.channel} from ${conv.participantName ?? "Customer"}${optOutCheck.optedOut ? " (OPT-OUT)" : escCheck.escalate ? " (ESCALATED)" : ""}`,
      body: input.body.trim().slice(0, 400),
      metadata: { conversationId: conv.id, messageId: inserted.id, isMock: conv.channel !== "web_chat" },
      actorType: "system",
    });
  }

  return {
    duplicate: false,
    message: inserted,
    optedOut: optOutCheck.optedOut,
    escalated: escCheck.escalate,
  };
}

export async function postConversationReplyOrNote(
  db: Database,
  audit: AuditService,
  input: {
    conversationId: string;
    body: string;
    kind: "reply" | "note";
    messageKind?: "free_form" | "template";
    idempotencyKey?: string | null;
    bypassBusinessHours?: boolean;
    nowUtc?: Date;
    actorId: string;
    actorName?: string;
  },
) {
  const [conv] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  if (!conv) throw new ConversationError("NOT_FOUND", "Conversation not found");

  const key = input.idempotencyKey?.trim() || `out_${conv.id}_${crypto.randomUUID()}`;
  const [existing] = await db
    .select()
    .from(messages)
    .where(eq(messages.idempotencyKey, key))
    .limit(1);
  if (existing) {
    return { duplicate: true, message: existing, policyBlocked: false };
  }

  const now = input.nowUtc ?? new Date();

  if (input.kind === "note") {
    const [note] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        direction: "internal",
        channel: "internal",
        messageKind: "note",
        senderType: "user",
        senderName: input.actorName ?? "Team",
        body: input.body.trim(),
        approvalStatus: "not_required",
        deliveryStatus: "delivered",
        provider: "internal",
        idempotencyKey: key,
        isMock: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return { duplicate: false, message: note!, policyBlocked: false };
  }

  const messageKind = input.messageKind ?? "free_form";

  // Check WhatsApp 24h free-form rule before sending.
  if (
    conv.channel === "whatsapp" &&
    messageKind === "free_form" &&
    !isWhatsappFreeFormAllowed(conv.lastCustomerMessageAt, now)
  ) {
    throw new ConversationError(
      "WHATSAPP_WINDOW_EXPIRED",
      "Free-form WhatsApp reply refused: more than 24 hours have passed since the customer's last message (use an approved template instead).",
    );
  }

  const policy = await checkOutboundPolicy(db, {
    channel: conv.channel as "email" | "whatsapp" | "web_chat",
    actionType: "outbound_message",
    accountId: conv.accountId,
    contactName: conv.participantName,
    phoneE164:
      conv.channel === "whatsapp" && conv.participantAddress?.startsWith("+")
        ? conv.participantAddress
        : null,
    bypassBusinessHours: input.bypassBusinessHours,
    nowUtc: now,
  });

  if (policy.reasons.includes("opt_out_active")) {
    throw new ConversationError(
      "OPTED_OUT",
      "Outbound message blocked: this contact has opted out.",
    );
  }

  // Copilot mode: save as pending_approval draft — NEVER invoke outbound adapter.
  if (policy.requiresApproval) {
    const [draft] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        direction: "outbound",
        channel: conv.channel,
        messageKind,
        senderType: "user",
        senderName: input.actorName ?? "Draft (Copilot)",
        body: input.body.trim(),
        approvalStatus: "pending_approval",
        deliveryStatus: "draft",
        provider:
          conv.channel === "email"
            ? "mock_email"
            : conv.channel === "whatsapp"
              ? "mock_whatsapp"
              : "web_chat",
        idempotencyKey: key,
        isMock: conv.channel !== "web_chat",
        metadata: { policyReasons: policy.reasons },
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await db
      .update(conversations)
      .set({ status: "pending_approval", updatedAt: now })
      .where(eq(conversations.id, conv.id));

    await audit.record({
      actorType: "user",
      actorId: input.actorId,
      action: "message.pending_approval",
      entityType: "conversation",
      entityId: conv.id,
      changes: { messageId: draft!.id, channel: conv.channel },
    });

    return { duplicate: false, message: draft!, policyBlocked: true, reasons: policy.reasons };
  }

  if (!policy.allowed) {
    throw new ConversationError(
      "INVALID_STATE",
      `Outbound message blocked by policy: ${policy.reasons.join(", ")} (IST: ${policy.localTimeDisplay}).`,
    );
  }

  let provider = "web_chat";
  let externalMessageId: string | null = `webchat_${key.slice(0, 20)}`;
  let deliveryStatus: "mock_sent" | "delivered" = "delivered";

  if (conv.channel === "email") {
    const res = sendViaMockEmail({
      toAddress: conv.participantAddress,
      subject: conv.subject,
      body: input.body.trim(),
      idempotencyKey: key,
    });
    provider = res.provider;
    externalMessageId = res.externalMessageId;
    deliveryStatus = res.deliveryStatus;
  } else if (conv.channel === "whatsapp") {
    const res = sendViaMockWhatsapp({
      toAddress: conv.participantAddress,
      body: input.body.trim(),
      messageKind,
      idempotencyKey: key,
    });
    provider = res.provider;
    externalMessageId = res.externalMessageId;
    deliveryStatus = res.deliveryStatus;
  }

  const [sent] = await db
    .insert(messages)
    .values({
      conversationId: conv.id,
      direction: "outbound",
      channel: conv.channel,
      messageKind,
      senderType: "user",
      senderName: input.actorName ?? "OSWAR Teck",
      body: input.body.trim(),
      approvalStatus: "not_required",
      deliveryStatus,
      provider,
      externalMessageId,
      idempotencyKey: key,
      isMock: conv.channel !== "web_chat",
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await db
    .update(conversations)
    .set({ lastMessageAt: now, updatedAt: now })
    .where(eq(conversations.id, conv.id));

  if (conv.accountId) {
    await createActivity(db, {
      accountId: conv.accountId,
      opportunityId: conv.opportunityId,
      contactId: conv.contactId,
      type: conv.channel as "email" | "whatsapp" | "web_chat",
      direction: "outbound",
      summary: `Outbound ${conv.channel}${conv.channel !== "web_chat" ? " (MOCK)" : ""} to ${conv.participantName ?? "Customer"}`,
      body: input.body.trim().slice(0, 400),
      metadata: { conversationId: conv.id, messageId: sent!.id, provider },
      actorType: "user",
      actorId: input.actorId,
    });
  }

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "message.mock_sent",
    entityType: "conversation",
    entityId: conv.id,
    changes: { messageId: sent!.id, provider, deliveryStatus },
  });

  return { duplicate: false, message: sent!, policyBlocked: false };
}

export async function reviewPendingMessage(
  db: Database,
  audit: AuditService,
  input: {
    conversationId: string;
    messageId: string;
    decision: "approve" | "reject";
    bypassBusinessHours?: boolean;
    actorId: string;
  },
) {
  const [conv] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  if (!conv) throw new ConversationError("NOT_FOUND", "Conversation not found");

  const [msg] = await db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.id, input.messageId),
        eq(messages.conversationId, conv.id),
      ),
    )
    .limit(1);
  if (!msg) throw new ConversationError("NOT_FOUND", "Message not found");
  if (msg.approvalStatus !== "pending_approval") {
    throw new ConversationError("INVALID_STATE", "Message is not pending approval");
  }

  const now = new Date();
  if (input.decision === "reject") {
    await db
      .update(messages)
      .set({
        approvalStatus: "rejected",
        deliveryStatus: "blocked",
        approvedBy: input.actorId,
        approvedAt: now,
        updatedAt: now,
      })
      .where(eq(messages.id, msg.id));

    await db
      .update(conversations)
      .set({ status: "open", updatedAt: now })
      .where(eq(conversations.id, conv.id));

    await audit.record({
      actorType: "user",
      actorId: input.actorId,
      action: "message.rejected",
      entityType: "conversation",
      entityId: conv.id,
      changes: { messageId: msg.id },
    });

    return { ok: true, decision: "reject", deliveryStatus: "blocked" };
  }

  // Re-check WhatsApp 24h window and opt-out policy right before sending!
  if (
    conv.channel === "whatsapp" &&
    msg.messageKind === "free_form" &&
    !isWhatsappFreeFormAllowed(conv.lastCustomerMessageAt, now)
  ) {
    throw new ConversationError(
      "WHATSAPP_WINDOW_EXPIRED",
      "Cannot send approved WhatsApp free-form reply: 24-hour customer window expired.",
    );
  }

  const policy = await checkOutboundPolicy(db, {
    channel: conv.channel as "email" | "whatsapp" | "web_chat",
    actionType: "outbound_message",
    accountId: conv.accountId,
    contactName: conv.participantName,
    phoneE164:
      conv.channel === "whatsapp" && conv.participantAddress?.startsWith("+")
        ? conv.participantAddress
        : null,
    approved: true,
    bypassBusinessHours: input.bypassBusinessHours,
    nowUtc: now,
  });

  if (policy.reasons.includes("opt_out_active")) {
    throw new ConversationError(
      "OPTED_OUT",
      "Cannot send approved reply: contact opted out.",
    );
  }
  if (!policy.allowed) {
    throw new ConversationError(
      "INVALID_STATE",
      `Blocked by policy: ${policy.reasons.join(", ")}`,
    );
  }

  let externalMessageId = `webchat_${msg.id.slice(0, 16)}`;
  let deliveryStatus: "mock_sent" | "delivered" = "delivered";
  if (conv.channel === "email") {
    const res = sendViaMockEmail({
      toAddress: conv.participantAddress,
      subject: conv.subject,
      body: msg.body,
      idempotencyKey: msg.id,
    });
    externalMessageId = res.externalMessageId;
    deliveryStatus = res.deliveryStatus;
  } else if (conv.channel === "whatsapp") {
    const res = sendViaMockWhatsapp({
      toAddress: conv.participantAddress,
      body: msg.body,
      messageKind: (msg.messageKind as "free_form" | "template") || "free_form",
      idempotencyKey: msg.id,
    });
    externalMessageId = res.externalMessageId;
    deliveryStatus = res.deliveryStatus;
  }

  await db
    .update(messages)
    .set({
      approvalStatus: "approved",
      deliveryStatus,
      externalMessageId,
      approvedBy: input.actorId,
      approvedAt: now,
      updatedAt: now,
    })
    .where(eq(messages.id, msg.id));

  await db
    .update(conversations)
    .set({ status: "open", lastMessageAt: now, updatedAt: now })
    .where(eq(conversations.id, conv.id));

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "message.approved_and_mock_sent",
    entityType: "conversation",
    entityId: conv.id,
    changes: { messageId: msg.id, deliveryStatus },
  });

  return { ok: true, decision: "approve", deliveryStatus };
}

export async function refreshConversationAiDraft(
  db: Database,
  audit: AuditService,
  input: { conversationId: string; actorId: string },
) {
  const detail = await getConversationDetail(db, input.conversationId);
  if (!detail) throw new ConversationError("NOT_FOUND", "Conversation not found");

  const draft = await generateConversationAiDraft({
    contactName: detail.conversation.participantName ?? "there",
    channel: detail.conversation.channel,
    messages: detail.messages
      .filter((m) => m.direction !== "internal")
      .map((m) => ({ direction: m.direction, body: m.body })),
  });

  await db
    .update(conversations)
    .set({
      aiSummary: draft.summary,
      aiObjections: draft.objections,
      aiDraftReply: draft.draftReply,
      aiProviderUsed: draft.providerUsed,
      ...(draft.needsEscalation && detail.conversation.status !== "opted_out"
        ? {
            status: "escalated",
            escalationReason: draft.escalationReason,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, input.conversationId));

  await audit.record({
    actorType: "agent",
    actorId: input.actorId,
    action: "conversation.ai_draft_generated",
    entityType: "conversation",
    entityId: input.conversationId,
    changes: {
      providerUsed: draft.providerUsed,
      needsEscalation: draft.needsEscalation,
    },
  });

  return draft;
}

export async function createPublicChatToken(
  db: Database,
  audit: AuditService,
  input: { conversationId: string; ttlHours?: number; actorId: string },
) {
  const [conv] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  if (!conv) throw new ConversationError("NOT_FOUND", "Conversation not found");

  const rawToken = generateChatToken();
  const tokenHash = hashChatToken(rawToken);
  const expiresAt = new Date(
    Date.now() + (input.ttlHours ?? 72) * 60 * 60 * 1000,
  );

  await db
    .update(conversations)
    .set({
      publicTokenHash: tokenHash,
      publicTokenExpiresAt: expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conv.id));

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "conversation.public_chat_link_created",
    entityType: "conversation",
    entityId: conv.id,
    changes: { expiresAt: expiresAt.toISOString() },
  });

  return { token: rawToken, path: `/chat/${rawToken}`, expiresAt: expiresAt.toISOString() };
}

/**
 * Public read: exposes ONLY public customer/outbound messages for this single chat.
 * Exposes ZERO account info, internal notes, deals, or CRM IDs.
 */
export async function getPublicChatByToken(db: Database, rawToken: string) {
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashChatToken(rawToken);
  const [conv] = await db
    .select({
      id: conversations.id,
      status: conversations.status,
      participantName: conversations.participantName,
      publicTokenExpiresAt: conversations.publicTokenExpiresAt,
    })
    .from(conversations)
    .where(eq(conversations.publicTokenHash, tokenHash))
    .limit(1);

  if (!conv) return null;
  if (conv.publicTokenExpiresAt && conv.publicTokenExpiresAt.getTime() < Date.now()) {
    throw new ConversationError("TOKEN_EXPIRED", "This chat link has expired.");
  }

  const publicMsgs = await db
    .select({
      direction: messages.direction,
      senderName: messages.senderName,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conv.id),
        or(
          eq(messages.direction, "inbound"),
          and(
            eq(messages.direction, "outbound"),
            inArray(messages.deliveryStatus, ["delivered", "mock_sent"]),
          ),
        ),
      ),
    )
    .orderBy(asc(messages.createdAt));

  return {
    status: conv.status,
    greetingName: conv.participantName ?? "Guest",
    expiresAt: conv.publicTokenExpiresAt?.toISOString() ?? null,
    messages: publicMsgs.map((m) => ({
      from: m.direction === "inbound" ? "you" : "oswar",
      senderName: m.direction === "inbound" ? "You" : "OSWAR Teck",
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function postPublicChatMessage(
  db: Database,
  audit: AuditService,
  input: { rawToken: string; body: string },
) {
  const clean = input.body.trim();
  if (!clean || clean.length > MAX_PUBLIC_CHAT_LENGTH) {
    throw new ConversationError(
      "VALIDATION_FAILED",
      `Message must be between 1 and ${MAX_PUBLIC_CHAT_LENGTH} characters.`,
    );
  }
  const tokenHash = hashChatToken(input.rawToken);
  const [conv] = await db
    .select({
      id: conversations.id,
      publicTokenExpiresAt: conversations.publicTokenExpiresAt,
    })
    .from(conversations)
    .where(eq(conversations.publicTokenHash, tokenHash))
    .limit(1);

  if (!conv) throw new ConversationError("NOT_FOUND", "Chat link not found.");
  if (conv.publicTokenExpiresAt && conv.publicTokenExpiresAt.getTime() < Date.now()) {
    throw new ConversationError("TOKEN_EXPIRED", "This chat link has expired.");
  }

  return ingestInboundMessage(db, audit, {
    conversationId: conv.id,
    body: clean,
  });
}
