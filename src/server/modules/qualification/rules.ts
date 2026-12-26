export interface RuleSetConfig {
  version: string;
  scaleReviewSubIndustries: string[];
  suitability: {
    weights: {
      criticalMachinery: number;
      continuousProcess: number;
      scaleEmployees: number;
      monitoringReadiness: number;
      maintenanceSignal: number;
    };
    thresholds: {
      minCoverageForBand: number;
      highMin: number;
      mediumMin: number;
    };
  };
}

export const DEFAULT_RULE_SET_V0: RuleSetConfig = {
  version: "v0",
  scaleReviewSubIndustries: ["fabrication", "garment_unit"],
  suitability: {
    weights: {
      criticalMachinery: 35,
      continuousProcess: 30,
      scaleEmployees: 15,
      monitoringReadiness: 10,
      maintenanceSignal: 10,
    },
    thresholds: {
      minCoverageForBand: 50,
      highMin: 70,
      mediumMin: 45,
    },
  },
};

export const INDIAN_STATES_AND_UTS = new Set([
  "andhra pradesh",
  "arunachal pradesh",
  "assam",
  "bihar",
  "chhattisgarh",
  "goa",
  "gujarat",
  "haryana",
  "himachal pradesh",
  "jharkhand",
  "karnataka",
  "kerala",
  "madhya pradesh",
  "maharashtra",
  "manipur",
  "meghalaya",
  "mizoram",
  "nagaland",
  "odisha",
  "punjab",
  "rajasthan",
  "sikkim",
  "tamil nadu",
  "telangana",
  "tripura",
  "uttar pradesh",
  "uttarakhand",
  "west bengal",
  "andaman and nicobar islands",
  "chandigarh",
  "dadra and nagar haveli and daman and diu",
  "delhi",
  "jammu and kashmir",
  "ladakh",
  "lakshadweep",
  "puducherry",
]);

export function parseFacilityLocation(raw: string): {
  city: string | null;
  state: string | null;
  country: string;
  isIndia: boolean;
} {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const city = parts[0] ?? null;
  const stateOrRegion = parts[1] ?? null;
  const isIndia = Boolean(
    stateOrRegion && INDIAN_STATES_AND_UTS.has(stateOrRegion.toLowerCase()),
  );
  return {
    city,
    state: stateOrRegion,
    country: isIndia ? "IN" : stateOrRegion ?? "UNKNOWN",
    isIndia,
  };
}

export type QualificationStatus =
  | "qualified"
  | "needs_review"
  | "not_fit"
  | "incomplete";

export type BuyingIntentStatus = "observed" | "not_observed" | "unknown";
export type DataConfidenceStatus = "high" | "medium" | "low" | "unknown";
export type PriorityBand = "A" | "B" | "C" | "D";
export type SuitabilityBand = "high" | "medium" | "low" | "insufficient_data";

export interface EvidenceItem {
  id: string;
  field: string;
  value: unknown;
  sourceType: string;
  directness: "direct" | "inferred";
  reviewStatus: "unreviewed" | "accepted" | "rejected" | "conflicting" | "stale";
  sourceUrl?: string | null;
  observedAt?: Date | null;
}

export interface SuitabilityFactor {
  factor:
    | "critical_machinery"
    | "continuous_process"
    | "scale_employees"
    | "monitoring_readiness"
    | "maintenance_signal";
  weight: number;
  state: "known" | "unknown";
  points: number;
  directness: "direct" | "inferred" | null;
  detail: string;
  evidenceIds: string[];
}

export interface SuitabilityAssessment {
  score: number;
  rangeMax: number;
  coverage: number;
  band: SuitabilityBand;
  factors: SuitabilityFactor[];
  evidenceIds: string[];
  missing: string[];
}

export interface FullCompanyAssessment {
  companyFit: {
    status: QualificationStatus;
    reasonCodes: string[];
    evidenceIds: string[];
    missing: string[];
  };
  buyingIntent: {
    status: BuyingIntentStatus;
    reasonCodes: string[];
    evidenceIds: string[];
  };
  dataConfidence: {
    status: DataConfidenceStatus;
    reasonCodes: string[];
    evidenceIds: string[];
  };
  priority: PriorityBand;
  suitability: SuitabilityAssessment | null;
  hasConflict: boolean;
  conflictingEvidenceIds: string[];
  ruleSetVersion: string;
}

function isUsableEvidence(e: EvidenceItem): boolean {
  return e.reviewStatus !== "rejected" && e.reviewStatus !== "stale";
}

function isAuthoritativeSource(sourceType: string): boolean {
  return sourceType === "official_website" || sourceType === "government";
}

export function detectEvidenceConflicts(items: EvidenceItem[]): {
  hasConflict: boolean;
  conflictingIds: string[];
} {
  const usable = items.filter(isUsableEvidence);
  const flagged = usable
    .filter((e) => e.reviewStatus === "conflicting")
    .map((e) => e.id);

  const subIndustryClaims = usable.filter((e) => e.field === "sub_industry");
  const distinctSubIndustries = new Set(
    subIndustryClaims.map((e) => String(e.value).trim().toLowerCase()),
  );

  const conflictingIds = new Set(flagged);
  if (distinctSubIndustries.size > 1) {
    for (const claim of subIndustryClaims) {
      conflictingIds.add(claim.id);
    }
  }

  return {
    hasConflict: conflictingIds.size > 0,
    conflictingIds: Array.from(conflictingIds),
  };
}

export function scorePlantSuitability(
  items: EvidenceItem[],
  config: RuleSetConfig = DEFAULT_RULE_SET_V0,
): SuitabilityAssessment {
  const usable = items.filter(isUsableEvidence);
  const weights = config.suitability.weights;
  const factors: SuitabilityFactor[] = [];
  const allEvidenceIds = new Set<string>();
  const missing: string[] = [];

  // 1. Critical machinery (35): 3+ => 35, 2 => 25, 1 => 15.
  const assetClaims = usable.filter((e) => e.field === "asset_class");
  const uniqueAssets = new Set(
    assetClaims.map((e) => String(e.value).trim().toLowerCase()).filter(Boolean),
  );
  if (uniqueAssets.size > 0) {
    let base = 15;
    if (uniqueAssets.size >= 3) base = weights.criticalMachinery;
    else if (uniqueAssets.size === 2) base = 25;
    const allInferred = assetClaims.every((c) => c.directness === "inferred");
    const points = allInferred ? Math.round(base / 2) : base;
    const ids = assetClaims.map((c) => c.id);
    ids.forEach((id) => allEvidenceIds.add(id));
    factors.push({
      factor: "critical_machinery",
      weight: weights.criticalMachinery,
      state: "known",
      points,
      directness: allInferred ? "inferred" : "direct",
      detail: `${uniqueAssets.size} asset class${uniqueAssets.size === 1 ? "" : "es"} evidenced`,
      evidenceIds: ids,
    });
  } else {
    missing.push("critical_machinery");
    factors.push({
      factor: "critical_machinery",
      weight: weights.criticalMachinery,
      state: "unknown",
      points: 0,
      directness: null,
      detail: "No machinery evidence",
      evidenceIds: [],
    });
  }

  // 2. Continuous or downtime-sensitive process (30): true => 30, false => 0.
  const contClaims = usable.filter((e) => e.field === "continuous_operation");
  if (contClaims.length > 0) {
    const isContinuous = contClaims.some((c) => c.value === true || c.value === "true");
    const allInferred = contClaims.every((c) => c.directness === "inferred");
    const base = isContinuous ? weights.continuousProcess : 0;
    const points = allInferred ? Math.round(base / 2) : base;
    const ids = contClaims.map((c) => c.id);
    ids.forEach((id) => allEvidenceIds.add(id));
    factors.push({
      factor: "continuous_process",
      weight: weights.continuousProcess,
      state: "known",
      points,
      directness: allInferred ? "inferred" : "direct",
      detail: isContinuous ? "Continuous operation evidenced" : "Non-continuous operation",
      evidenceIds: ids,
    });
  } else {
    missing.push("continuous_process");
    factors.push({
      factor: "continuous_process",
      weight: weights.continuousProcess,
      state: "unknown",
      points: 0,
      directness: null,
      detail: "Operation continuity unknown",
      evidenceIds: [],
    });
  }

  // 3. Scale (employees at site) (15): 500+ => 15, 200-499 => 10, <200 => 5.
  const scaleClaims = usable.filter((e) => e.field === "scale_employees");
  const numericScales = scaleClaims
    .map((c) => ({ claim: c, n: Number(c.value) }))
    .filter((entry) => Number.isFinite(entry.n) && entry.n > 0);
  if (numericScales.length > 0) {
    const best = numericScales.reduce((a, b) => (b.n > a.n ? b : a));
    let base = 5;
    if (best.n >= 500) base = weights.scaleEmployees;
    else if (best.n >= 200) base = 10;
    const points = best.claim.directness === "inferred" ? Math.round(base / 2) : base;
    const ids = scaleClaims.map((c) => c.id);
    ids.forEach((id) => allEvidenceIds.add(id));
    factors.push({
      factor: "scale_employees",
      weight: weights.scaleEmployees,
      state: "known",
      points,
      directness: best.claim.directness,
      detail: `~${best.n} employees at site`,
      evidenceIds: ids,
    });
  } else {
    missing.push("scale_employees");
    factors.push({
      factor: "scale_employees",
      weight: weights.scaleEmployees,
      state: "unknown",
      points: 0,
      directness: null,
      detail: "Site headcount unknown",
      evidenceIds: [],
    });
  }

  // 4. Monitoring readiness (PLC, SCADA, sensors) (10).
  const monClaims = usable.filter((e) => e.field === "monitoring_system");
  if (monClaims.length > 0) {
    const allInferred = monClaims.every((c) => c.directness === "inferred");
    const points = allInferred
      ? Math.round(weights.monitoringReadiness / 2)
      : weights.monitoringReadiness;
    const ids = monClaims.map((c) => c.id);
    ids.forEach((id) => allEvidenceIds.add(id));
    factors.push({
      factor: "monitoring_readiness",
      weight: weights.monitoringReadiness,
      state: "known",
      points,
      directness: allInferred ? "inferred" : "direct",
      detail: String(monClaims[0]!.value),
      evidenceIds: ids,
    });
  } else {
    missing.push("monitoring_readiness");
    factors.push({
      factor: "monitoring_readiness",
      weight: weights.monitoringReadiness,
      state: "unknown",
      points: 0,
      directness: null,
      detail: "Monitoring system unknown",
      evidenceIds: [],
    });
  }

  // 5. Maintenance pain signal (10).
  const maintClaims = usable.filter((e) => e.field === "maintenance_signal");
  if (maintClaims.length > 0) {
    const allInferred = maintClaims.every((c) => c.directness === "inferred");
    const points = allInferred
      ? Math.round(weights.maintenanceSignal / 2)
      : weights.maintenanceSignal;
    const ids = maintClaims.map((c) => c.id);
    ids.forEach((id) => allEvidenceIds.add(id));
    factors.push({
      factor: "maintenance_signal",
      weight: weights.maintenanceSignal,
      state: "known",
      points,
      directness: allInferred ? "inferred" : "direct",
      detail: String(maintClaims[0]!.value),
      evidenceIds: ids,
    });
  } else {
    missing.push("maintenance_signal");
    factors.push({
      factor: "maintenance_signal",
      weight: weights.maintenanceSignal,
      state: "unknown",
      points: 0,
      directness: null,
      detail: "No maintenance signal evidenced",
      evidenceIds: [],
    });
  }

  const score = factors.reduce((sum, f) => sum + f.points, 0);
  const coverage = factors
    .filter((f) => f.state === "known")
    .reduce((sum, f) => sum + f.weight, 0);
  const rangeMax = score + (100 - coverage);

  let band: SuitabilityBand;
  if (coverage < config.suitability.thresholds.minCoverageForBand) {
    band = "insufficient_data";
  } else if (score >= config.suitability.thresholds.highMin) {
    band = "high";
  } else if (score >= config.suitability.thresholds.mediumMin) {
    band = "medium";
  } else {
    band = "low";
  }

  return {
    score,
    rangeMax,
    coverage,
    band,
    factors,
    evidenceIds: Array.from(allEvidenceIds),
    missing,
  };
}

/**
 * Evaluates company fit, buying intent, data confidence, priority, and
 * per-plant predictive-maintenance suitability (FLOWS.md §5 and §6).
 */
export function assessCompany(input: {
  evidence: EvidenceItem[];
  researchChecked: boolean;
  config?: RuleSetConfig;
}): FullCompanyAssessment {
  const config = input.config ?? DEFAULT_RULE_SET_V0;
  const usable = input.evidence.filter(isUsableEvidence);
  const conflict = detectEvidenceConflicts(usable);

  const subClaims = usable.filter((e) => e.field === "sub_industry");
  const subValues = Array.from(
    new Set(subClaims.map((c) => String(c.value).trim().toLowerCase())),
  );
  const hasTrader = subValues.includes("trader");
  const nonTraderSubs = subValues.filter((s) => s !== "trader");

  const mfgClaims = usable.filter(
    (e) =>
      e.field === "manufacturing_activity" ||
      (e.field === "sub_industry" &&
        String(e.value).trim().toLowerCase() !== "trader"),
  );
  const hasManufacturing = mfgClaims.length > 0;
  const hasDirectAuthoritativeMfg = mfgClaims.some(
    (e) => e.directness === "direct" && isAuthoritativeSource(e.sourceType),
  );

  const facilityClaims = usable.filter((e) => e.field === "facility_location");
  const parsedLocations = facilityClaims.map((c) => ({
    claim: c,
    loc: parseFacilityLocation(String(c.value)),
  }));
  const hasIndiaFacility = parsedLocations.some((l) => l.loc.isIndia);
  const hasForeignOnly =
    parsedLocations.length > 0 && parsedLocations.every((l) => !l.loc.isIndia);

  const fitEvidenceIds = new Set<string>();
  for (const c of [...mfgClaims, ...subClaims, ...facilityClaims]) {
    fitEvidenceIds.add(c.id);
  }

  let fitStatus: QualificationStatus;
  let fitReasons: string[];
  const fitMissing: string[] = [];

  // First matching rule wins (FLOWS.md §5).
  if (hasTrader && !hasManufacturing) {
    fitStatus = "not_fit";
    fitReasons = ["NO_MANUFACTURING"];
  } else if (hasForeignOnly) {
    fitStatus = "not_fit";
    fitReasons = ["NO_INDIA_FACILITY"];
  } else if (conflict.hasConflict) {
    fitStatus = "needs_review";
    fitReasons = ["EVIDENCE_CONFLICT"];
  } else if (!hasManufacturing) {
    fitStatus = "incomplete";
    fitReasons = ["MANUFACTURING_UNKNOWN"];
    fitMissing.push("manufacturing_activity");
  } else if (!hasIndiaFacility) {
    fitStatus = "incomplete";
    fitReasons = ["FACILITY_UNKNOWN"];
    fitMissing.push("facility_location");
  } else if (nonTraderSubs.length === 0) {
    fitStatus = "needs_review";
    fitReasons = ["SUBINDUSTRY_UNKNOWN"];
    fitMissing.push("sub_industry");
  } else if (
    nonTraderSubs.some((s) => config.scaleReviewSubIndustries.includes(s))
  ) {
    fitStatus = "needs_review";
    fitReasons = ["SCALE_REVIEW"];
  } else if (!hasDirectAuthoritativeMfg) {
    fitStatus = "needs_review";
    fitReasons = ["WEAK_EVIDENCE"];
  } else {
    fitStatus = "qualified";
    fitReasons = ["ICP_MATCH"];
  }

  // Buying intent: observed only with dated, sourced intent evidence.
  const intentClaims = usable.filter(
    (e) => e.field === "buying_intent" && Boolean(e.observedAt) && Boolean(e.sourceUrl),
  );
  const buyingIntent: FullCompanyAssessment["buyingIntent"] =
    intentClaims.length > 0
      ? {
          status: "observed",
          reasonCodes: ["DATED_INTENT_SIGNAL"],
          evidenceIds: intentClaims.map((c) => c.id),
        }
      : input.researchChecked
        ? {
            status: "not_observed",
            reasonCodes: [],
            evidenceIds: [],
          }
        : {
            status: "unknown",
            reasonCodes: [],
            evidenceIds: [],
          };

  // Data confidence.
  let confidenceStatus: DataConfidenceStatus;
  let confidenceReasons: string[];
  if (usable.length === 0) {
    confidenceStatus = "unknown";
    confidenceReasons = ["NO_EVIDENCE"];
  } else if (
    conflict.hasConflict ||
    usable.every((e) => e.directness === "inferred")
  ) {
    confidenceStatus = "low";
    confidenceReasons = conflict.hasConflict
      ? ["EVIDENCE_CONFLICT"]
      : ["INFERRED_ONLY"];
  } else if (
    usable.some(
      (e) =>
        e.directness === "direct" && isAuthoritativeSource(e.sourceType),
    )
  ) {
    confidenceStatus = "high";
    confidenceReasons = ["OFFICIAL_SOURCE"];
  } else {
    confidenceStatus = "medium";
    confidenceReasons = ["SECONDARY_SOURCE"];
  }

  // Priority: A/B/C/D; low confidence caps at D.
  let priority: PriorityBand;
  if (confidenceStatus === "low") {
    priority = "D";
  } else if (fitStatus === "qualified" && buyingIntent.status === "observed") {
    priority = "A";
  } else if (fitStatus === "qualified") {
    priority = "B";
  } else if (
    fitStatus === "needs_review" &&
    buyingIntent.status === "observed"
  ) {
    priority = "C";
  } else {
    priority = "D";
  }

  // Do not score not_fit, incomplete, or items with unresolved conflicts (FLOWS.md §6).
  const canScoreSuitability =
    (fitStatus === "qualified" || fitStatus === "needs_review") &&
    !conflict.hasConflict;

  const suitability = canScoreSuitability
    ? scorePlantSuitability(usable, config)
    : null;

  return {
    companyFit: {
      status: fitStatus,
      reasonCodes: fitReasons,
      evidenceIds: Array.from(fitEvidenceIds),
      missing: fitMissing,
    },
    buyingIntent,
    dataConfidence: {
      status: confidenceStatus,
      reasonCodes: confidenceReasons,
      evidenceIds: usable.map((c) => c.id),
    },
    priority,
    suitability,
    hasConflict: conflict.hasConflict,
    conflictingEvidenceIds: conflict.conflictingIds,
    ruleSetVersion: config.version,
  };
}
