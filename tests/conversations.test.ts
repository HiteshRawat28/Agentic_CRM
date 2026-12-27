import { describe, expect, it } from "vitest";
import {
  checkPublicChatRateLimit,
  detectOptOut,
  detectUnsupportedProductQuestion,
  generateChatToken,
  hashChatToken,
  isWhatsappFreeFormAllowed,
} from "@/server/modules/conversations/guards";
import { generateConversationAiDraft } from "@/server/modules/conversations/ai";

describe("M2 conversations guards & explicit AI mode", () => {
  it("enforces the 24-hour WhatsApp free-form window strictly", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const within = new Date("2026-12-27T11:00:00Z"); // 23h ago
    const expired = new Date("2026-12-27T09:59:00Z"); // 24h + 1m ago

    expect(isWhatsappFreeFormAllowed(null, now)).toBe(false);
    expect(isWhatsappFreeFormAllowed(within, now)).toBe(true);
    expect(isWhatsappFreeFormAllowed(expired, now)).toBe(false);
  });

  it("detects opt-out requests in English and Hinglish", () => {
    expect(detectOptOut("Please stop messaging me on WhatsApp").optedOut).toBe(true);
    expect(detectOptOut("Unsubscribe me").optedOut).toBe(true);
    expect(detectOptOut("Message mat bhejo").optedOut).toBe(true);
    expect(detectOptOut("Tell me more about predictive maintenance").optedOut).toBe(false);
  });

  it("flags unsupported product questions for human escalation", () => {
    expect(detectUnsupportedProductQuestion("What is your pricing per furnace?").escalate).toBe(true);
    expect(detectUnsupportedProductQuestion("Is it compatible with Siemens S7 PLC?").escalate).toBe(true);
    expect(detectUnsupportedProductQuestion("Do you guarantee 99% accuracy?").escalate).toBe(true);
    expect(detectUnsupportedProductQuestion("What is the deployment timeline?").escalate).toBe(true);
    expect(detectUnsupportedProductQuestion("Hello, we run a steel plant in Pune.").escalate).toBe(false);
  });

  it("hashes unguessable chat tokens and rate-limits public chat requests", () => {
    const t = generateChatToken();
    expect(t.length).toBeGreaterThanOrEqual(32);
    expect(hashChatToken(t)).not.toBe(t);
    expect(hashChatToken(t)).toHaveLength(64);

    const key = `test-rl-${Date.now()}`;
    expect(checkPublicChatRateLimit(key, 1000, 2, 60_000)).toBe(true);
    expect(checkPublicChatRateLimit(key, 2000, 2, 60_000)).toBe(true);
    expect(checkPublicChatRateLimit(key, 3000, 2, 60_000)).toBe(false);
    expect(checkPublicChatRateLimit(key, 65_000, 2, 60_000)).toBe(true);
  });

  it("generates honest mock AI draft and refuses silent fallback when gemini key is missing", async () => {
    const draft = await generateConversationAiDraft({
      contactName: "Ravi",
      channel: "email",
      mode: "mock",
      messages: [
        { direction: "inbound", body: "What is the price and is it compatible with SCADA?" },
      ],
    });
    expect(draft.providerUsed).toBe("mock");
    expect(draft.needsEscalation).toBe(true);
    expect(draft.objections).toContain("pricing_concern");
    expect(draft.objections).toContain("compatibility_question");

    const origKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      await expect(
        generateConversationAiDraft({
          contactName: "Ravi",
          channel: "email",
          mode: "gemini",
          messages: [{ direction: "inbound", body: "Hi" }],
        }),
      ).rejects.toThrow(/GEMINI_API_KEY/);
    } finally {
      if (origKey !== undefined) process.env.GEMINI_API_KEY = origKey;
    }
  });
});
