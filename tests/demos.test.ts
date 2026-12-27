import { describe, expect, it } from "vitest";
import {
  generateSampleSlots,
  SAMPLE_DEMO_HOSTS,
} from "@/server/modules/demos/calendar";
import { bookDemoSchema, demoActionSchema } from "@/lib/schemas/demos";

describe("M3 mock calendar slots & demo schemas", () => {
  it("generates Mon-Sat IST sample slots excluding Sundays", () => {
    // Start on Saturday 2026-12-26 00:00 UTC -> Sunday 2026-12-27 must be skipped
    const slots = generateSampleSlots(new Date("2026-12-26T00:00:00Z"), 3);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => !s.labelIst.startsWith("Sun"))).toBe(true);
    expect(SAMPLE_DEMO_HOSTS.length).toBe(2);
  });

  it("validates booking and action payloads", () => {
    expect(
      bookDemoSchema.safeParse({
        accountId: "11111111-1111-4111-8111-111111111111",
        hostKey: "demo-host-1",
        slotStartUtc: "2026-12-28T04:30:00.000Z",
        meetingTitle: "Plant PdM Demo",
      }).success,
    ).toBe(true);
    expect(demoActionSchema.safeParse({ action: "missed" }).success).toBe(true);
    expect(demoActionSchema.safeParse({ action: "cancel" }).success).toBe(true);
    expect(
      demoActionSchema.safeParse({
        action: "reschedule",
        newHostKey: "demo-host-2",
        newSlotStartUtc: "2026-12-29T04:30:00.000Z",
      }).success,
    ).toBe(true);
  });
});
