import { verifyTwilioSignature } from "@/server/modules/calls/twilio";

export const dynamic = "force-dynamic";

const PROBE_TWIML = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="en-IN">Twilio trial custom webhook probe succeeded. Goodbye.</Say>
  <Hangup/>
</Response>`;

function resolveCanonicalUrl(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost) {
    return `${forwardedProto || "https"}://${forwardedHost}${url.pathname}${url.search}`;
  }
  return url.toString();
}

export async function POST(request: Request) {
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!authToken) {
    return new Response("Twilio auth token not configured", { status: 503 });
  }

  const formData = await request.formData().catch(() => null);
  const params: Record<string, string> = {};
  if (formData) {
    for (const [k, v] of formData.entries()) {
      if (typeof v === "string") params[k] = v;
    }
  }

  const signature = request.headers.get("x-twilio-signature");
  const canonicalUrl = resolveCanonicalUrl(request);
  const valid =
    verifyTwilioSignature({
      authToken,
      signature,
      url: canonicalUrl,
      params,
    }) ||
    verifyTwilioSignature({
      authToken,
      signature,
      url: request.url,
      params,
    });

  if (!valid) {
    return new Response("Invalid Twilio signature", { status: 403 });
  }

  return new Response(PROBE_TWIML, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}
