import { getDb } from "@/db";
import { requireSession } from "@/lib/campaigns-api";
import { jsonData, jsonError } from "@/lib/http";
import { findActiveOptOut } from "@/server/modules/calls/service";
import {
  isNumberAllowlisted,
  normalizeE164,
  parseDemoCallAllowlist,
  runTwilioWebhookProbe,
} from "@/server/modules/calls/twilio";
import { z } from "zod";

export const dynamic = "force-dynamic";

const probeSchema = z.object({
  to: z.string().trim().min(7, "Enter an E.164 phone number (e.g. +91...)"),
});

function resolvePublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  const auth = await requireSession(request, { requireCsrf: true });
  if ("response" in auth) return auth.response;

  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_PHONE_NUMBER?.trim();
  const rawAllowlist = process.env.DEMO_CALL_ALLOWLIST;

  if (!accountSid || !authToken || !from) {
    return jsonError(
      "PROVIDER_UNAVAILABLE",
      "Twilio env vars (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER) are not all set on this server.",
      503,
    );
  }

  const allowlist = parseDemoCallAllowlist(rawAllowlist);
  if (allowlist.size === 0) {
    return jsonError(
      "FORBIDDEN",
      "DEMO_CALL_ALLOWLIST is empty or invalid. Add your Verified Caller ID in E.164 format first.",
      403,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_FAILED", "Invalid JSON body", 400);
  }

  const parsed = probeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Invalid phone number",
      400,
    );
  }

  const toE164 = normalizeE164(parsed.data.to);
  if (!toE164) {
    return jsonError(
      "VALIDATION_FAILED",
      "Phone number must be valid E.164 format (e.g. +919876543210).",
      400,
    );
  }

  if (!isNumberAllowlisted(toE164, rawAllowlist)) {
    return jsonError(
      "FORBIDDEN",
      "Outbound call blocked: this number is not in DEMO_CALL_ALLOWLIST.",
      403,
    );
  }

  try {
    const db = getDb();
    const optOut = await findActiveOptOut(db, { phoneE164: toE164 });
    if (optOut) {
      return jsonError(
        "CONFLICT",
        `Outbound call blocked: this number opted out (${optOut.reason}).`,
        409,
      );
    }

    const origin = resolvePublicOrigin(request);
    const webhookUrl = `${origin}/api/v1/calls/twilio-probe/twiml`;

    const result = await runTwilioWebhookProbe({
      accountSid,
      authToken,
      from,
      to: toE164,
      webhookUrl,
    });

    return jsonData(result);
  } catch (error) {
    console.error(
      "Twilio webhook probe error:",
      error instanceof Error ? error.message : "unknown",
    );
    return jsonError(
      "PROVIDER_UNAVAILABLE",
      "Twilio probe request failed before receiving a response.",
      502,
    );
  }
}
