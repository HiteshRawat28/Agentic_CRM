const LEGAL_SUFFIXES = new Set([
  "pvt",
  "private",
  "ltd",
  "limited",
  "llp",
  "inc",
  "incorporated",
  "corp",
  "corporation",
  "co",
  "company",
]);

const IGNORED_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "rediffmail.com",
  "icloud.com",
  "protonmail.com",
  "indiamart.com",
  "justdial.com",
  "tradeindia.com",
  "linkedin.com",
  "facebook.com",
  "exportersindia.com",
]);

const CIN_REGEX = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;

export function normalizeCompanyName(raw: string): string {
  const tokens = raw
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

  // Strip trailing legal suffixes repeatedly (e.g. "Private Limited", "Pvt Ltd").
  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1];
    if (last && LEGAL_SUFFIXES.has(last)) {
      tokens.pop();
    } else {
      break;
    }
  }

  return tokens.join(" ");
}

export function normalizeDomain(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  let host: string;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    host = new URL(withScheme).hostname.toLowerCase();
  } catch {
    return null;
  }

  if (host.startsWith("www.")) {
    host = host.slice(4);
  }
  host = host.replace(/\.+$/, "");

  if (!host || !host.includes(".") || IGNORED_DOMAINS.has(host)) {
    return null;
  }

  return host;
}

export function normalizeCin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  return CIN_REGEX.test(cleaned) ? cleaned : null;
}

export function normalizePlace(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.normalize("NFKC").trim().replace(/\s+/g, " ");
  return cleaned || null;
}

export function normalizeIndustry(
  raw: string | null | undefined,
): "steel" | "automobile" | "textile" | "other" | "unknown" {
  if (!raw) return "unknown";
  const value = raw.trim().toLowerCase();
  if (value.includes("steel") || value.includes("ispat") || value.includes("foundry")) {
    return "steel";
  }
  if (value.includes("auto") || value.includes("vehicle")) {
    return "automobile";
  }
  if (value.includes("textile") || value.includes("apparel") || value.includes("fabric")) {
    return "textile";
  }
  return value ? "other" : "unknown";
}

function buildTrigrams(input: string): Set<string> {
  const padded = `  ${input.toLowerCase().trim()} `;
  const set = new Set<string>();
  if (padded.length < 3) return set;
  for (let i = 0; i <= padded.length - 3; i++) {
    set.add(padded.slice(i, i + 3));
  }
  return set;
}

/**
 * Pure JS approximation of PostgreSQL pg_trgm similarity() for unit tests and
 * in-memory comparisons. The database path also uses pg_trgm directly.
 */
export function trigramSimilarity(a: string, b: string): number {
  const setA = buildTrigrams(a);
  const setB = buildTrigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let shared = 0;
  for (const tri of setA) {
    if (setB.has(tri)) shared++;
  }
  return shared / (setA.size + setB.size - shared);
}

export const SIMILAR_NAME_THRESHOLD = 0.8;
export const POSSIBLE_DUPLICATE_NAME_THRESHOLD = 0.55;

export interface MatchCandidate {
  id: string;
  normalizedName: string;
  domain: string | null;
  cin: string | null;
  hqState: string | null;
  hqCity: string | null;
  similarity?: number;
}

export interface IncomingAccountFields {
  normalizedName: string;
  domain: string | null;
  cin: string | null;
  hqState: string | null;
  hqCity: string | null;
}

export type MatchDecision =
  | { kind: "auto_link"; targetId: string; reason: "same_cin" | "same_domain_similar_name" }
  | {
      kind: "review";
      targetId: string;
      reason:
        | "conflicting_cin"
        | "same_domain_different_name"
        | "same_name_and_location"
        | "similar_name_missing_domain";
      similarity: number;
    }
  | { kind: "new" };

/**
 * Implements FLOWS.md §4 deduplication rules in exact priority order.
 */
export function decideAccountMatch(
  incoming: IncomingAccountFields,
  candidates: MatchCandidate[],
): MatchDecision {
  // 1. Exact CIN auto-link.
  if (incoming.cin) {
    const exactCin = candidates.find((c) => c.cin && c.cin === incoming.cin);
    if (exactCin) {
      return { kind: "auto_link", targetId: exactCin.id, reason: "same_cin" };
    }
  }

  let bestReview: Extract<MatchDecision, { kind: "review" }> | null = null;
  const recordReview = (
    candidate: Extract<MatchDecision, { kind: "review" }>,
  ) => {
    if (!bestReview || candidate.similarity > bestReview.similarity) {
      bestReview = candidate;
    }
  };

  for (const candidate of candidates) {
    const similarity =
      candidate.similarity ??
      trigramSimilarity(incoming.normalizedName, candidate.normalizedName);
    const sameName =
      Boolean(incoming.normalizedName) &&
      incoming.normalizedName === candidate.normalizedName;
    const isSimilarName = sameName || similarity >= SIMILAR_NAME_THRESHOLD;
    const sameDomain =
      Boolean(incoming.domain) &&
      Boolean(candidate.domain) &&
      incoming.domain === candidate.domain;
    const hasDifferentCins =
      Boolean(incoming.cin) &&
      Boolean(candidate.cin) &&
      incoming.cin !== candidate.cin;
    const sameStateAndCity =
      Boolean(incoming.hqState) &&
      Boolean(candidate.hqState) &&
      Boolean(incoming.hqCity) &&
      Boolean(candidate.hqCity) &&
      incoming.hqState!.toLowerCase() === candidate.hqState!.toLowerCase() &&
      incoming.hqCity!.toLowerCase() === candidate.hqCity!.toLowerCase();
    const citiesKnownToDiffer =
      Boolean(incoming.hqCity) &&
      Boolean(candidate.hqCity) &&
      incoming.hqCity!.toLowerCase() !== candidate.hqCity!.toLowerCase();

    // 2. Different CINs never auto-link; queue review if otherwise similar.
    if (hasDifferentCins) {
      if (sameDomain || sameName || similarity >= POSSIBLE_DUPLICATE_NAME_THRESHOLD) {
        recordReview({
          kind: "review",
          targetId: candidate.id,
          reason: "conflicting_cin",
          similarity,
        });
      }
      continue;
    }

    // 3. Same domain and similar name -> auto-link immediately.
    if (sameDomain && isSimilarName) {
      return {
        kind: "auto_link",
        targetId: candidate.id,
        reason: "same_domain_similar_name",
      };
    }

    // 4. Same domain, different name -> possible group company -> review.
    if (sameDomain && !isSimilarName) {
      recordReview({
        kind: "review",
        targetId: candidate.id,
        reason: "same_domain_different_name",
        similarity,
      });
      continue;
    }

    // 5. Same normalized name + same state and city -> review.
    if (sameName && sameStateAndCity) {
      recordReview({
        kind: "review",
        targetId: candidate.id,
        reason: "same_name_and_location",
        similarity: 1,
      });
      continue;
    }

    // 6. Trigram similarity >= 0.55, at least one lacks a domain, cities not known to differ -> review.
    if (
      similarity >= POSSIBLE_DUPLICATE_NAME_THRESHOLD &&
      (!incoming.domain || !candidate.domain) &&
      !citiesKnownToDiffer
    ) {
      recordReview({
        kind: "review",
        targetId: candidate.id,
        reason: "similar_name_missing_domain",
        similarity,
      });
    }
  }

  return bestReview ?? { kind: "new" };
}

/**
 * Sorted advisory lock keys prevent deadlocks between concurrent workers
 * matching overlapping CIN, domain, or normalized company name.
 */
export function buildAdvisoryLockKeys(input: {
  cin: string | null;
  domain: string | null;
  normalizedName: string;
}): string[] {
  const keys: string[] = [];
  if (input.cin) keys.push(`cin:${input.cin}`);
  if (input.domain) keys.push(`domain:${input.domain}`);
  if (input.normalizedName) keys.push(`name:${input.normalizedName}`);
  return Array.from(new Set(keys)).sort();
}
