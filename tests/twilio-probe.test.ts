import { describe, expect, it, vi } from "vitest";
import {
  computeTwilioSignature,
  isNumberAllowlisted,
  normalizeE164,
  parseDemoCallAllowlist,
  runTwilioWebhookProbe,
  verifyTwilioSignature,
} from "@/server/modules/calls/twilio";

describe("Twilio allowlist, signature validation, and webhook probe", () => {
  it("parses DEMO_CALL_ALLOWLIST strictly in E.164 format", () => {
    const allow = parseDemoCallAllowlist("+91 98765-43210, invalid, +14155550100");
    expect(Array.from(allow)).toEqual(["+919876543210", "+14155550100"]);
    expect(isNumberAllowlisted("+919876543210", "+919876543210")).toBe(true);
    expect(isNumberAllowlisted("+911111111111", "+919876543210")).toBe(false);
    expect(normalizeE164("9876543210")).toBeNull();
  });

  it("verifies Twilio HMAC-SHA1 signatures in constant time", () => {
    const url = "https://agentic-crm-nu.vercel.app/api/v1/calls/twilio-probe/twiml";
    const params = { CallSid: "CA123", From: "+14155550100", To: "+919876543210" };
    const sig = computeTwilioSignature("secret-token", url, params);

    expect(
      verifyTwilioSignature({
        authToken: "secret-token",
        signature: sig,
        url,
        params,
      }),
    ).toBe(true);
    expect(
      verifyTwilioSignature({
        authToken: "secret-token",
        signature: sig,
        url,
        params: { ...params, To: "+910000000000" },
      }),
    ).toBe(false);
    expect(
      verifyTwilioSignature({
        authToken: "wrong-token",
        signature: sig,
        url,
        params,
      }),
    ).toBe(false);
  });

  it("handles accepted and rejected Twilio outbound webhook probe responses", async () => {
    const okFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ sid: "CA_TEST", status: "queued" }), {
        status: 201,
      }),
    );
    const ok = await runTwilioWebhookProbe({
      accountSid: "AC_TEST",
      authToken: "tok",
      from: "+14155550100",
      to: "+919876543210",
      webhookUrl: "https://agentic-crm-nu.vercel.app/api/v1/calls/twilio-probe/twiml",
      fetchImpl: okFetch,
    });
    expect(ok.accepted).toBe(true);
    expect(ok.twilioHttpStatus).toBe(201);
    expect(ok.callSid).toBe("CA_TEST");

    const rejFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 21219,
          message: "Trial accounts have limited parameter access",
        }),
        { status: 400 },
      ),
    );
    const rej = await runTwilioWebhookProbe({
      accountSid: "AC_TEST",
      authToken: "tok",
      from: "+14155550100",
      to: "+919876543210",
      webhookUrl: "https://agentic-crm-nu.vercel.app/api/v1/calls/twilio-probe/twiml",
      fetchImpl: rejFetch,
    });
    expect(rej.accepted).toBe(false);
    expect(rej.twilioHttpStatus).toBe(400);
    expect(rej.twilioErrorCode).toBe(21219);
  });
});
