import { describe, expect, it } from "vitest";
import {
  DEFAULT_PIPELINE_STAGES,
  isStageTransitionAllowed,
} from "@/server/modules/core/service";
import {
  DEFAULT_POLICY_CONFIG,
  evaluateOutboundPolicy,
  formatPaiseInr,
  isWithinBusinessHours,
} from "@/server/modules/policy/service";
import { createOpportunitySchema, moveStageSchema } from "@/lib/schemas/core";

describe("M1 shared core: stage transitions, policy engine & money/time helpers", () => {
  it("allows only declared pipeline stage transitions and blocks illegal jumps", () => {
    const newLead = DEFAULT_PIPELINE_STAGES.find((s) => s.key === "new_lead")!;
    const closedWon = DEFAULT_PIPELINE_STAGES.find((s) => s.key === "closed_won")!;

    expect(isStageTransitionAllowed(newLead, "discovery")).toBe(true);
    expect(isStageTransitionAllowed(newLead, "closed_lost")).toBe(true);
    expect(isStageTransitionAllowed(newLead, "closed_won")).toBe(false);
    expect(isStageTransitionAllowed(newLead, "proposal")).toBe(false);
    expect(isStageTransitionAllowed(newLead, "new_lead")).toBe(false);
    expect(isStageTransitionAllowed(closedWon, "discovery")).toBe(false);
  });

  it("enforces IST business hours, opt-out, and Copilot approval in policy engine", () => {
    // 2026-12-28 is Monday. 05:30 UTC = 11:00 IST (within 09:00-18:00 Mon-Sat)
    const insideIst = new Date("2026-12-28T05:30:00Z");
    // 2026-12-28 14:30 UTC = 20:00 IST (outside 09:00-18:00)
    const outsideIst = new Date("2026-12-28T14:30:00Z");
    // 2026-12-27 is Sunday (outside Mon-Sat)
    const sundayIst = new Date("2026-12-27T05:30:00Z");

    expect(isWithinBusinessHours(insideIst, DEFAULT_POLICY_CONFIG)).toBe(true);
    expect(isWithinBusinessHours(outsideIst, DEFAULT_POLICY_CONFIG)).toBe(false);
    expect(isWithinBusinessHours(sundayIst, DEFAULT_POLICY_CONFIG)).toBe(false);

    // Autonomous inside hours, not opted out -> allowed
    expect(
      evaluateOutboundPolicy({
        policy: DEFAULT_POLICY_CONFIG,
        channel: "email",
        actionType: "outbound_message",
        optedOut: false,
        nowUtc: insideIst,
      }).allowed,
    ).toBe(true);

    // Opt-out blocks even if approved & inside hours
    const optedOutRes = evaluateOutboundPolicy({
      policy: DEFAULT_POLICY_CONFIG,
      channel: "call",
      actionType: "outbound_call",
      optedOut: true,
      approved: true,
      nowUtc: insideIst,
    });
    expect(optedOutRes.allowed).toBe(false);
    expect(optedOutRes.reasons).toContain("opt_out_active");

    // Outside business hours blocks outbound email
    const afterHours = evaluateOutboundPolicy({
      policy: DEFAULT_POLICY_CONFIG,
      channel: "email",
      actionType: "outbound_message",
      optedOut: false,
      nowUtc: outsideIst,
    });
    expect(afterHours.allowed).toBe(false);
    expect(afterHours.reasons).toContain("outside_business_hours");

    // Copilot requires approval
    const copilotUnapproved = evaluateOutboundPolicy({
      policy: { ...DEFAULT_POLICY_CONFIG, mode: "copilot" },
      channel: "whatsapp",
      actionType: "outbound_message",
      optedOut: false,
      approved: false,
      nowUtc: insideIst,
    });
    expect(copilotUnapproved.allowed).toBe(false);
    expect(copilotUnapproved.requiresApproval).toBe(true);
    expect(copilotUnapproved.reasons).toContain("copilot_approval_required");

    // Copilot approved inside hours -> allowed
    expect(
      evaluateOutboundPolicy({
        policy: { ...DEFAULT_POLICY_CONFIG, mode: "copilot" },
        channel: "whatsapp",
        actionType: "outbound_message",
        optedOut: false,
        approved: true,
        nowUtc: insideIst,
      }).allowed,
    ).toBe(true);

    // Internal notes always allowed
    expect(
      evaluateOutboundPolicy({
        policy: { ...DEFAULT_POLICY_CONFIG, mode: "copilot" },
        channel: "internal",
        actionType: "internal_note",
        optedOut: true,
        nowUtc: sundayIst,
      }).allowed,
    ).toBe(true);
  });

  it("formats integer paise to INR and validates core schemas", () => {
    expect(formatPaiseInr(25000000)).toBe("₹2,50,000");
    expect(moveStageSchema.safeParse({ toStageKey: "discovery", reason: "ok" }).success).toBe(false);
    expect(
      moveStageSchema.safeParse({ toStageKey: "discovery", reason: "Call held" }).success,
    ).toBe(true);
    expect(
      createOpportunitySchema.safeParse({ title: "Pilot" }).success,
    ).toBe(false);
  });
});
