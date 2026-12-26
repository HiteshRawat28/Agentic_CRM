import { describe, expect, it, vi } from "vitest";
import { callTokenRequestSchema } from "@/lib/schemas/calls";
import {
  buildCallSystemInstruction,
  GEMINI_LIVE_MODEL,
  VOICE_CALL_TOOLS,
} from "@/server/modules/calls/config";
import { mintGeminiLiveToken } from "@/server/modules/calls/token";

describe("Gemini Live voice demo config and ephemeral tokens", () => {
  it("declares all four required tools", () => {
    expect(VOICE_CALL_TOOLS.map((t) => t.name)).toEqual([
      "saveInsight",
      "requestTransfer",
      "recordOptOut",
      "endCall",
    ]);
  });

  it("builds system instruction with AI disclosure, one question rule, and no invented facts", () => {
    const instruction = buildCallSystemInstruction({
      accountName: "Aravali Ispat Pvt Ltd",
      industry: "steel",
      contactName: "Ravi Sharma",
    });
    expect(instruction).toContain("AI assistant from OSWAR Teck");
    expect(instruction).toContain("have a minute");
    expect(instruction).toContain("ONE short question at a time");
    expect(instruction).toContain("machines and unplanned downtime");
    expect(instruction).toContain("Do NOT invent product specifications");
    expect(instruction).toContain("recordOptOut");
  });

  it("locks model and systemInstruction into single-use ephemeral token without thinkingLevel", async () => {
    const create = vi.fn().mockResolvedValue({ name: "auth_tokens/ephemeral-123" });
    const result = await mintGeminiLiveToken({
      apiKey: "test-server-key",
      accountName: "Aravali Ispat Pvt Ltd",
      industry: "steel",
      contactName: "Ravi Sharma",
      nowMs: 1_700_000_000_000,
      client: { authTokens: { create } },
    });

    expect(result.token).toBe("auth_tokens/ephemeral-123");
    expect(result.model).toBe(GEMINI_LIVE_MODEL);
    expect(result.apiVersion).toBe("v1beta");
    expect(create).toHaveBeenCalledTimes(1);

    const callArg = create.mock.calls[0]![0];
    expect(callArg.config.uses).toBe(1);
    expect(callArg.config.liveConnectConstraints.model).toBe("gemini-3.8-live");
    expect(
      callArg.config.liveConnectConstraints.config.systemInstruction,
    ).toContain("OSWAR Teck");
    expect(
      callArg.config.liveConnectConstraints.config.thinkingLevel,
    ).toBeUndefined();
    expect(
      callArg.config.liveConnectConstraints.config.inputAudioTranscription,
    ).toEqual({});
    expect(
      callArg.config.liveConnectConstraints.config.outputAudioTranscription,
    ).toEqual({});
  });

  it("validates token request payload", () => {
    expect(
      callTokenRequestSchema.safeParse({
        accountId: "not-a-uuid",
        contactName: "Ravi",
      }).success,
    ).toBe(false);
    expect(
      callTokenRequestSchema.safeParse({
        accountId: "11111111-1111-4111-8111-111111111111",
        contactName: "A",
      }).success,
    ).toBe(false);
    expect(
      callTokenRequestSchema.safeParse({
        accountId: "11111111-1111-4111-8111-111111111111",
        contactName: "Ravi Sharma",
      }).success,
    ).toBe(true);
  });
});
