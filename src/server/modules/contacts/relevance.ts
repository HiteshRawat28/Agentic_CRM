const ROLE_MAILBOX_PREFIXES = new Set([
  "info",
  "sales",
  "admin",
  "contact",
  "support",
  "hello",
  "hr",
  "accounts",
  "enquiry",
  "inquiry",
  "office",
  "careers",
  "marketing",
  "billing",
  "noreply",
  "no-reply",
]);

export type ContactRelevance = "high" | "medium" | "contextual" | "unknown";

export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

export function isRoleMailbox(email: string | null | undefined): boolean {
  const norm = normalizeEmail(email);
  if (!norm) return false;
  const localPart = norm.split("@")[0] ?? "";
  return ROLE_MAILBOX_PREFIXES.has(localPart);
}

export function normalizePersonName(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function arePersonNamesCompatible(a: string, b: string): boolean {
  const normA = normalizePersonName(a);
  const normB = normalizePersonName(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  const tokensA = normA.split(" ");
  const tokensB = normB.split(" ");
  // Compatible if first name matches and one is a subset or prefix of the other.
  if (tokensA[0] !== tokensB[0]) return false;
  if (tokensA.length === 1 || tokensB.length === 1) return true;
  return tokensA[tokensA.length - 1] === tokensB[tokensB.length - 1];
}

/**
 * Classifies contact relevance according to FLOWS.md §5.
 */
export function classifyContactRelevance(
  jobTitle: string | null | undefined,
  employmentStatus: "current" | "former" | "unknown",
): ContactRelevance {
  if (employmentStatus !== "current" || !jobTitle?.trim()) {
    return "unknown";
  }
  const t = jobTitle.toLowerCase();

  if (
    /\b(maintenance|reliability|plant|factory|works|engineering)\b/.test(t)
  ) {
    return "high";
  }
  if (
    /\b(operations|production|managing director|md|ceo|owner|director)\b/.test(
      t,
    )
  ) {
    return "medium";
  }
  if (/\b(procurement|purchase|purchasing|buyer)\b/.test(t)) {
    return "contextual";
  }
  return "unknown";
}
