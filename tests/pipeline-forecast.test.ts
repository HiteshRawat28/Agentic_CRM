import { describe, expect, it } from "vitest";
import {
  computeStalledFlag,
  computeWeightedForecast,
  FORECAST_ESTIMATE_LABEL,
  resolveRuleTargetStage,
} from "@/server/modules/pipeline/forecast";

describe("M5 pipeline forecast, stalled flags & rule-based stage transitions", () => {
  it("matches hand-worked weighted forecast totals by owner, region, and month", () => {
    const forecast = computeWeightedForecast([
      {
        stageKey: "discovery",
        stageName: "Discovery",
        probability: 20,
        isWon: false,
        isLost: false,
        amountPaise: 10_000_000, // ₹1,00,000 -> weighted ₹20,000 (2,000,000)
        ownerName: "Asha Rep",
        region: "Maharashtra",
        expectedCloseDate: "2027-01-20",
      },
      {
        stageKey: "proposal",
        stageName: "Proposal / Quote",
        probability: 65,
        isWon: false,
        isLost: false,
        amountPaise: 20_000_000, // ₹2,00,000 -> weighted ₹1,30,000 (13,000,000)
        ownerName: "Asha Rep",
        region: "Gujarat",
        expectedCloseDate: "2027-02-15",
      },
      {
        stageKey: "closed_won",
        stageName: "Closed Won",
        probability: 100,
        isWon: true,
        isLost: false,
        amountPaise: 30_000_000, // ₹3,00,000 won (excluded from open pipeline)
        ownerName: "Asha Rep",
        region: "Maharashtra",
        expectedCloseDate: "2026-12-27",
      },
      {
        stageKey: "closed_lost",
        stageName: "Closed Lost",
        probability: 0,
        isWon: false,
        isLost: true,
        amountPaise: 5_000_000, // excluded
        ownerName: "Other Rep",
        region: "Tamil Nadu",
        expectedCloseDate: "2027-01-10",
      },
    ]);

    expect(forecast.label).toBe(FORECAST_ESTIMATE_LABEL);
    expect(forecast.openCount).toBe(2);
    expect(forecast.wonCount).toBe(1);
    expect(forecast.lostCount).toBe(1);
    expect(forecast.totalOpenPaise).toBe(30_000_000);
    expect(forecast.totalWeightedPaise).toBe(15_000_000); // 2,000,000 + 13,000,000
    expect(forecast.closedWonPaise).toBe(30_000_000);
    expect(forecast.byOwner[0]).toEqual({
      key: "Asha Rep",
      count: 2,
      totalPaise: 30_000_000,
      weightedPaise: 15_000_000,
    });
    expect(forecast.byRegion.find((r) => r.key === "Gujarat")?.weightedPaise).toBe(13_000_000);
    expect(forecast.byMonth.map((m) => m.key)).toEqual(["2027-01", "2027-02"]);
  });

  it("flags open deals stalled on missing next action, overdue action, or >7d inactivity", () => {
    const now = new Date("2026-12-27T12:00:00Z");

    expect(
      computeStalledFlag(
        {
          isWon: false,
          isLost: false,
          nextAction: "",
          nextActionDueAt: null,
          lastActivityAt: now,
        },
        now,
      ).reasons,
    ).toContain("missing_next_action");

    expect(
      computeStalledFlag(
        {
          isWon: false,
          isLost: false,
          nextAction: "Call buyer",
          nextActionDueAt: new Date("2026-12-20T00:00:00Z"),
          lastActivityAt: new Date("2026-12-15T00:00:00Z"),
        },
        now,
      ).reasons,
    ).toEqual(["overdue_next_action", "inactive_over_7d"]);

    expect(
      computeStalledFlag(
        {
          isWon: true,
          isLost: false,
          nextAction: null,
          nextActionDueAt: null,
          lastActivityAt: new Date("2025-01-01T00:00:00Z"),
        },
        now,
      ).isStalled,
    ).toBe(false);
  });

  it("advances stages by explicit rule only", () => {
    expect(resolveRuleTargetStage("discovery", "demo_booked")?.toStage).toBe("demo_scheduled");
    expect(resolveRuleTargetStage("new_lead", "order_paid")).toBeNull();
    expect(resolveRuleTargetStage("proposal", "buyer_accepted")?.toStage).toBe("negotiation");
    expect(resolveRuleTargetStage("negotiation", "order_paid")?.toStage).toBe("closed_won");
  });
});
