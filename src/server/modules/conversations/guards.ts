import crypto from "node:crypto";

export const WHATSAPP_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_PUBLIC_CHAT_LENGTH = 2000;

export function isWhatsappFreeFormAllowed(
  lastCustomerMessageAt: Date | string | null | undefined,
  nowUtc: Date = new Date(),
): boolean {
  if (!lastCustomerMessageAt) return false;
  const lastMs =
    lastCustomerMessageAt instanceof Date
      ? lastCustomerMessageAt.getTime()
      : Date.parse(lastCustomerMessageAt);
  if (Number.isNaN(lastMs)) return false;
  const diff = nowUtc.getTime() - lastMs;
  return diff >= 0 && diff <= WHATSAPP_WINDOW_MS;
}

const OPT_OUT_PATTERNS: RegExp[] = [
  /\b(unsubscribe|opt[\s-]?out|stop\s+calling|stop\s+messaging|stop\s+emailing|stop\s+whatsapp|do\s+not\s+contact|don'?t\s+contact|do\s+not\s+call|don'?t\s+call|remove\s+me|take\s+me\s+off|mat\s+bhejo|call\s+mat\s+karo|band\s+karo)\b/i,
];

export function detectOptOut(text: string): {
  optedOut: boolean;
  matched: string | null;
} {
  for (const re of OPT_OUT_PATTERNS) {
    const match = re.exec(text);
    if (match) {
      return { optedOut: true, matched: match[0] };
    }
  }
  return { optedOut: false, matched: null };
}

const UNSUPPORTED_PRODUCT_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(price|pricing|cost|quote|discount|budget|per\s+month|annual\s+fee|kitna\s+paisa|rate\s+kya)\b/i,
    reason: "Pricing or commercial discount question requires a human colleague.",
  },
  {
    pattern: /\b(accuracy|guarantee|guaranteed|sla|uptime\s+guarantee|false\s+positive|roi\s+guarantee)\b/i,
    reason: "Accuracy, SLA, or performance guarantee question requires human confirmation.",
  },
  {
    pattern: /\b(compatible|compatibility|sensor\s+type|plc|scada|sap|erp\s+integration|siemens|fanuc|allen[\s-]?bradley|modbus|opc[\s-]?ua)\b/i,
    reason: "Machine/protocol compatibility question requires engineering confirmation.",
  },
  {
    pattern: /\b(timeline|delivery\s+time|deploy(?:ment)?\s+time|how\s+many\s+weeks|iso\s*27001|soc\s*2|certification|warranty|contract\s+terms)\b/i,
    reason: "Deployment timeline, certification, or legal terms require a human colleague.",
  },
];

export function detectUnsupportedProductQuestion(text: string): {
  escalate: boolean;
  reason: string | null;
} {
  for (const rule of UNSUPPORTED_PRODUCT_RULES) {
    if (rule.pattern.test(text)) {
      return { escalate: true, reason: rule.reason };
    }
  }
  return { escalate: false, reason: null };
}

export function generateChatToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashChatToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

const rateBuckets = new Map<string, number[]>();

/**
 * Simple sliding-window in-memory limiter for public chat endpoints (20 req / 60 s per key).
 */
export function checkPublicChatRateLimit(
  key: string,
  nowMs: number = Date.now(),
  maxRequests = 20,
  windowMs = 60_000,
): boolean {
  const cutoff = nowMs - windowMs;
  const existing = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= maxRequests) {
    rateBuckets.set(key, existing);
    return false;
  }
  existing.push(nowMs);
  rateBuckets.set(key, existing);
  return true;
}
