import crypto from "node:crypto";

const E164_REGEX = /^\+[1-9]\d{6,14}$/;

export function normalizeE164(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-()]/g, "");
  return E164_REGEX.test(cleaned) ? cleaned : null;
}

export function parseDemoCallAllowlist(raw?: string | null): Set<string> {
  const set = new Set<string>();
  if (!raw) return set;
  for (const part of raw.split(/[,\n;]+/)) {
    const normalized = normalizeE164(part);
    if (normalized) set.add(normalized);
  }
  return set;
}

export function isNumberAllowlisted(
  phoneE164: string,
  rawAllowlist?: string | null,
): boolean {
  const normalized = normalizeE164(phoneE164);
  if (!normalized) return false;
  return parseDemoCallAllowlist(rawAllowlist).has(normalized);
}

export function computeTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
): string {
  const sortedKeys = Object.keys(params).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + (params[key] ?? "");
  }
  return crypto
    .createHmac("sha1", authToken)
    .update(data, "utf8")
    .digest("base64");
}

export function verifyTwilioSignature(input: {
  authToken: string;
  signature: string | null;
  url: string;
  params: Record<string, string>;
}): boolean {
  if (!input.signature || !input.authToken) return false;
  const expected = computeTwilioSignature(
    input.authToken,
    input.url,
    input.params,
  );
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input.signature.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface TwilioProbeResult {
  accepted: boolean;
  twilioHttpStatus: number;
  callSid: string | null;
  callStatus: string | null;
  twilioErrorCode: number | null;
  twilioErrorMessage: string | null;
  webhookUrl: string;
}

export async function runTwilioWebhookProbe(input: {
  accountSid: string;
  authToken: string;
  from: string;
  to: string;
  webhookUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<TwilioProbeResult> {
  const fetchFn = input.fetchImpl ?? fetch;
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(input.accountSid)}/Calls.json`;
  const basicAuth = Buffer.from(
    `${input.accountSid}:${input.authToken}`,
    "utf8",
  ).toString("base64");

  const body = new URLSearchParams({
    To: input.to,
    From: input.from,
    Url: input.webhookUrl,
    Method: "POST",
  });

  const res = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    signal: AbortSignal.timeout(10_000),
  });

  const json = (await res.json().catch(() => null)) as {
    sid?: string;
    status?: string;
    code?: number;
    message?: string;
  } | null;

  return {
    accepted: res.ok && Boolean(json?.sid),
    twilioHttpStatus: res.status,
    callSid: typeof json?.sid === "string" ? json.sid : null,
    callStatus: typeof json?.status === "string" ? json.status : null,
    twilioErrorCode: typeof json?.code === "number" ? json.code : null,
    twilioErrorMessage: typeof json?.message === "string" ? json.message : null,
    webhookUrl: input.webhookUrl,
  };
}
