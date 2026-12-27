import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { getDb, getPool } from "./index";
import {
  accounts,
  activities,
  buyerPos,
  catalogueProducts,
  conversations,
  demoBookings,
  leads,
  messages,
  opportunities,
  opportunityStageHistory,
  payments,
  quotes,
  quoteVersions,
  salesOrders,
  tasks,
  users,
  voiceCallInsights,
  voiceCalls,
  voiceCallTranscripts,
} from "./schema";
import { calculateQuoteTotals } from "../server/modules/quotes/pricing";

const DEMO_OPP_TITLE = "Aravali Ispat — Furnace PdM Rollout (Sample)";
const STALLED_OPP_TITLE = "Vindhya Ispat — Rolling Mill Assessment (Sample)";
const DEMO_QUOTE_NUMBER = "QT-DEMO-2026-0001";
const DEMO_ORDER_NUMBER = "SO-DEMO-2026-0001";
const DEMO_PO_NUMBER = "PO-ARA-2026-101";
const DEMO_PAY_KEY = "pay_demo_story_partial_001";
const DEMO_MSG_IN_KEY = "msg_demo_story_in_001";
const DEMO_MSG_OUT_KEY = "msg_demo_story_out_001";
const DEMO_MSG_NOTE_KEY = "msg_demo_story_note_001";
const DEMO_EXP_TASK_KEY = "task_demo_story_expansion_001";
const DEMO_REN_TASK_KEY = "task_demo_story_renewal_001";
const DEMO_FU_TASK_KEY = "task_demo_story_due_001";
const DEMO_CALL_SID = "DEMO_STORY_CALL_001";

async function seedDemoStory() {
  const db = getDb();

  const [admin] = await db.select().from(users).limit(1);
  if (!admin) throw new Error("Run pnpm db:seed first (no user found).");

  const leadRows = await db
    .select({
      leadId: leads.id,
      accountId: leads.accountId,
      accountName: accounts.displayName,
      hqState: accounts.hqState,
    })
    .from(leads)
    .innerJoin(accounts, eq(leads.accountId, accounts.id))
    .orderBy(accounts.displayName)
    .limit(5);

  if (leadRows.length === 0) {
    throw new Error("No leads found. Seed/run a Problem 1 discovery campaign first.");
  }

  const primary =
    leadRows.find((r) => r.accountName.toLowerCase().includes("aravali")) ??
    leadRows[0]!;
  const secondary =
    leadRows.find((r) => r.accountId !== primary.accountId) ?? primary;

  // 1. Sample catalogue lookup & server-computed quote totals
  const prodRows = await db.select().from(catalogueProducts);
  const cat = new Map(prodRows.map((p) => [p.sku, p]));
  if (!cat.has("PDM-PLATFORM-YR")) {
    throw new Error("Run pnpm db:seed first (catalogue_products missing).");
  }
  const calc = calculateQuoteTotals(
    [
      { sku: "PDM-PLATFORM-YR", quantity: 1, discountPct: 0 },
      { sku: "PDM-SENSOR-KIT", quantity: 2, discountPct: 0 },
      { sku: "PDM-ONBOARD", quantity: 1, discountPct: 0 },
    ],
    cat,
  );
  // ₹3,00,000 + ₹50,000 + ₹75,000 = ₹4,25,000 + 18% GST = ₹5,01,500 (50,150,000 paise)

  // 2. Demo browser voice call (idempotent by externalCallSid)
  let [callRow] = await db
    .select()
    .from(voiceCalls)
    .where(eq(voiceCalls.externalCallSid, DEMO_CALL_SID))
    .limit(1);

  if (!callRow) {
    const [inserted] = await db
      .insert(voiceCalls)
      .values({
        accountId: primary.accountId,
        contactName: "Vikram Deshmukh (Fictional)",
        contactNameNormalized: "vikram deshmukh (fictional)",
        channel: "browser",
        status: "completed",
        provider: "gemini_live",
        externalCallSid: DEMO_CALL_SID,
        summary:
          "Sample discovery call: 2 induction furnaces have unplanned bearing failures; agreed to a product demo.",
        endedReason: "Demo requested",
        turnCount: 2,
        createdBy: admin.id,
        startedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        endedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 180_000),
      })
      .returning();
    callRow = inserted!;

    await db.insert(voiceCallTranscripts).values([
      {
        callId: callRow.id,
        speaker: "assistant",
        text: "Namaste Vikram, I am Asha, an AI voice assistant from OSWAR Teck. Do you have a minute?",
        sequence: 0,
      },
      {
        callId: callRow.id,
        speaker: "user",
        text: "Yes, our two induction furnaces had bearing downtime last month. Can we see a demo?",
        sequence: 1,
      },
    ]).onConflictDoNothing();

    await db.insert(voiceCallInsights).values([
      {
        callId: callRow.id,
        accountId: primary.accountId,
        category: "machine",
        note: "Two induction furnaces are primary critical assets (fictional sample).",
      },
      {
        callId: callRow.id,
        accountId: primary.accountId,
        category: "next_step",
        note: "Contact requested a product demo with engineering.",
      },
    ]);
    console.log("Seeded demo voice call.");
  }

  // 3. Primary Opportunity (in negotiation) + Stalled Opportunity (in discovery)
  let [oppRow] = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.title, DEMO_OPP_TITLE))
    .limit(1);

  if (!oppRow) {
    const [inserted] = await db
      .insert(opportunities)
      .values({
        accountId: primary.accountId,
        leadId: primary.leadId,
        ownerId: admin.id,
        title: DEMO_OPP_TITLE,
        stageKey: "negotiation",
        amountPaise: calc.totalPaise,
        currency: "INR",
        region: primary.hqState ?? "Maharashtra",
        expectedCloseDate: "2027-01-31",
        nextAction: "Collect balance payment and confirm commissioning date",
        nextActionDueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date(),
        isSample: true,
      })
      .returning();
    oppRow = inserted!;

    await db.insert(opportunityStageHistory).values([
      { opportunityId: oppRow.id, fromStageKey: null, toStageKey: "new_lead", reason: "Seeded demo story lead", changedBy: admin.id },
      { opportunityId: oppRow.id, fromStageKey: "new_lead", toStageKey: "discovery", reason: "Asha discovery call completed", changedBy: admin.id },
      { opportunityId: oppRow.id, fromStageKey: "discovery", toStageKey: "demo_scheduled", reason: "Mock demo booked", changedBy: admin.id },
      { opportunityId: oppRow.id, fromStageKey: "demo_scheduled", toStageKey: "proposal", reason: "Quote QT-DEMO-2026-0001 issued", changedBy: admin.id },
      { opportunityId: oppRow.id, fromStageKey: "proposal", toStageKey: "negotiation", reason: "Buyer accepted quote & sent PO", changedBy: admin.id },
    ]);

    await db.insert(activities).values({
      accountId: primary.accountId,
      opportunityId: oppRow.id,
      type: "stage_change",
      direction: "internal",
      summary: "Demo story deal advanced to Negotiation / PO",
      body: "Sample end-to-end story (not real OSWAR Teck revenue).",
      actorType: "system",
    });
    console.log("Seeded primary demo opportunity.");
  }

  const [existingStalled] = await db
    .select({ id: opportunities.id })
    .from(opportunities)
    .where(eq(opportunities.title, STALLED_OPP_TITLE))
    .limit(1);

  if (!existingStalled) {
    await db.insert(opportunities).values({
      accountId: secondary.accountId,
      leadId: secondary.leadId,
      ownerId: admin.id,
      title: STALLED_OPP_TITLE,
      stageKey: "discovery",
      amountPaise: 30_000_000, // ₹3,00,000
      currency: "INR",
      region: secondary.hqState ?? "Gujarat",
      expectedCloseDate: "2027-02-28",
      nextAction: "Follow up with plant head",
      nextActionDueAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      lastActivityAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      isSample: true,
    });
    console.log("Seeded stalled demo opportunity.");
  }

  // 4. Mock WhatsApp Conversation + messages
  let [convRow] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.accountId, primary.accountId),
        eq(conversations.subject, "Furnace PdM Demo Follow-up (Sample)"),
      ),
    )
    .limit(1);

  if (!convRow) {
    const [inserted] = await db
      .insert(conversations)
      .values({
        accountId: primary.accountId,
        opportunityId: oppRow.id,
        channel: "whatsapp",
        status: "open",
        subject: "Furnace PdM Demo Follow-up (Sample)",
        participantName: "Vikram Deshmukh (Fictional)",
        participantAddress: "+919000000001",
        lastCustomerMessageAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        aiSummary: "[MOCK] Customer confirmed interest in pilot and asked for formal commercial quote.",
        aiObjections: ["pricing_concern"],
        aiDraftReply: "Thanks Vikram — I have shared the sample commercial quote for your review.",
        aiProviderUsed: "mock",
        isMock: true,
      })
      .returning();
    convRow = inserted!;
  }

  await db
    .insert(messages)
    .values([
      {
        conversationId: convRow.id,
        direction: "inbound",
        channel: "whatsapp",
        messageKind: "free_form",
        senderType: "customer",
        senderName: "Vikram Deshmukh (Fictional)",
        body: "Thanks for the demo! Please share the commercial quote for 1 plant license + 2 sensor kits.",
        approvalStatus: "not_required",
        deliveryStatus: "received",
        provider: "mock_whatsapp",
        idempotencyKey: DEMO_MSG_IN_KEY,
        isMock: true,
      },
      {
        conversationId: convRow.id,
        direction: "outbound",
        channel: "whatsapp",
        messageKind: "free_form",
        senderType: "user",
        senderName: admin.name,
        body: "Shared sample quote QT-DEMO-2026-0001 for your review (mock message).",
        approvalStatus: "not_required",
        deliveryStatus: "mock_sent",
        provider: "mock_whatsapp",
        idempotencyKey: DEMO_MSG_OUT_KEY,
        isMock: true,
      },
      {
        conversationId: convRow.id,
        direction: "internal",
        channel: "internal",
        messageKind: "note",
        senderType: "user",
        senderName: admin.name,
        body: "Internal note: buyer expects partial payment upfront upon PO.",
        approvalStatus: "not_required",
        deliveryStatus: "delivered",
        provider: "internal",
        idempotencyKey: DEMO_MSG_NOTE_KEY,
        isMock: false,
      },
    ])
    .onConflictDoNothing();

  // 5. Completed mock demo booking
  const demoSlot = new Date("2026-12-23T04:30:00.000Z");
  const [existingDemo] = await db
    .select({ id: demoBookings.id })
    .from(demoBookings)
    .where(
      and(
        eq(demoBookings.accountId, primary.accountId),
        eq(demoBookings.meetingTitle, "Aravali Ispat PdM Demo (Sample)"),
      ),
    )
    .limit(1);

  if (!existingDemo) {
    await db.insert(demoBookings).values({
      accountId: primary.accountId,
      opportunityId: oppRow.id,
      hostKey: "demo-host-1",
      hostName: "Sample Host A (Solutions Eng)",
      slotStartUtc: demoSlot,
      slotEndUtc: new Date(demoSlot.getTime() + 45 * 60 * 1000),
      status: "completed",
      meetingTitle: "Aravali Ispat PdM Demo (Sample)",
      mockMeetingUrl: "https://demo-calendar.invalid/oswar-mock/story-1",
      notes: "Completed sample demo with maintenance team.",
      createdBy: admin.id,
    });
    console.log("Seeded completed mock demo booking.");
  }

  // 6. Quote + immutable v1 + Buyer PO + Sales Order + Partial Mock Payment
  let [quoteRow] = await db
    .select()
    .from(quotes)
    .where(eq(quotes.quoteNumber, DEMO_QUOTE_NUMBER))
    .limit(1);

  if (!quoteRow) {
    const [q] = await db
      .insert(quotes)
      .values({
        accountId: primary.accountId,
        opportunityId: oppRow.id,
        quoteNumber: DEMO_QUOTE_NUMBER,
        currentVersion: 1,
        status: "accepted",
        createdBy: admin.id,
      })
      .returning();
    quoteRow = q!;
  }

  let [qvRow] = await db
    .select()
    .from(quoteVersions)
    .where(
      and(
        eq(quoteVersions.quoteId, quoteRow.id),
        eq(quoteVersions.versionNumber, 1),
      ),
    )
    .limit(1);

  if (!qvRow) {
    const [v] = await db
      .insert(quoteVersions)
      .values({
        quoteId: quoteRow.id,
        versionNumber: 1,
        lineItems: calc.lineItems,
        subtotalPaise: calc.subtotalPaise,
        discountPaise: calc.discountPaise,
        taxPaise: calc.taxPaise,
        totalPaise: calc.totalPaise,
        maxDiscountPctApplied: 0,
        requiresDiscountApproval: false,
        discountApprovalStatus: "not_required",
        validUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        buyerDecision: "accepted",
        buyerDecisionNote: "Accepted sample pilot quote.",
        buyerDecidedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
        notes: "Sample commercial quote — not approved by OSWAR Teck.",
        isSample: true,
      })
      .returning();
    qvRow = v!;
  }

  let [poRow] = await db
    .select()
    .from(buyerPos)
    .where(eq(buyerPos.poNumber, DEMO_PO_NUMBER))
    .limit(1);

  if (!poRow) {
    const [p] = await db
      .insert(buyerPos)
      .values({
        accountId: primary.accountId,
        quoteId: quoteRow.id,
        quoteVersionId: qvRow.id,
        poNumber: DEMO_PO_NUMBER,
        amountPaise: calc.totalPaise,
        status: "verified",
        notes: "Sample buyer PO (separate record from Sales Order).",
      })
      .returning();
    poRow = p!;
  }

  let [orderRow] = await db
    .select()
    .from(salesOrders)
    .where(eq(salesOrders.orderNumber, DEMO_ORDER_NUMBER))
    .limit(1);

  if (!orderRow) {
    const [so] = await db
      .insert(salesOrders)
      .values({
        accountId: primary.accountId,
        opportunityId: oppRow.id,
        quoteId: quoteRow.id,
        quoteVersionId: qvRow.id,
        buyerPoId: poRow.id,
        orderNumber: DEMO_ORDER_NUMBER,
        totalPaise: calc.totalPaise,
        paidPaise: 20_000_000, // ₹2,00,000 partial mock payment
        paymentStatus: "partially_paid",
        deliveryStatus: "pending_handoff",
      })
      .returning();
    orderRow = so!;
  }

  await db
    .insert(payments)
    .values({
      salesOrderId: orderRow.id,
      amountPaise: 20_000_000, // ₹2,00,000
      method: "mock_neft",
      status: "mock_succeeded",
      reference: "MOCK-NEFT-ARA-001",
      idempotencyKey: DEMO_PAY_KEY,
      isMock: true,
    })
    .onConflictDoNothing();

  // 7. Follow-up, Expansion & Renewal tasks (idempotent)
  await db
    .insert(tasks)
    .values([
      {
        accountId: primary.accountId,
        opportunityId: oppRow.id,
        taskType: "follow_up",
        title: "Collect balance payment for SO-DEMO-2026-0001 (Sample)",
        description: "Due task ready to test 'Process due tasks' on /tasks.",
        status: "pending",
        dueAt: new Date(Date.now() - 30 * 60 * 1000),
        assigneeId: admin.id,
        idempotencyKey: DEMO_FU_TASK_KEY,
        createdBy: admin.id,
      },
      {
        accountId: primary.accountId,
        opportunityId: oppRow.id,
        taskType: "expansion",
        title: "Expansion review: Aravali Plant 2 (Sample)",
        dueAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        assigneeId: admin.id,
        idempotencyKey: DEMO_EXP_TASK_KEY,
        createdBy: admin.id,
      },
      {
        accountId: primary.accountId,
        opportunityId: oppRow.id,
        taskType: "renewal",
        title: "Annual renewal check: QT-DEMO-2026-0001 (Sample)",
        dueAt: new Date(Date.now() + 330 * 24 * 60 * 60 * 1000),
        assigneeId: admin.id,
        idempotencyKey: DEMO_REN_TASK_KEY,
        createdBy: admin.id,
      },
    ])
    .onConflictDoNothing();

  console.log("DEMO_STORY_SEED_OK", {
    account: primary.accountName,
    quote: DEMO_QUOTE_NUMBER,
    po: DEMO_PO_NUMBER,
    order: DEMO_ORDER_NUMBER,
    paidStatus: "partially_paid",
  });
}

seedDemoStory()
  .catch((e) => {
    console.error("Demo story seed failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end().catch(() => {});
  });
