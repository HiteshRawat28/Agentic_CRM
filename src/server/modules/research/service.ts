import crypto from "node:crypto";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  evidence,
  facilities,
  facilityAssets,
  leadAssessments,
  leads,
  ruleSets,
  sourceRecords,
} from "@/db/schema";
import type { AuditService } from "../audit/service";
import type { LlmProvider, WebResearchProvider } from "../providers/types";
import {
  assessCompany,
  DEFAULT_RULE_SET_V0,
  detectEvidenceConflicts,
  parseFacilityLocation,
  type EvidenceItem,
  type RuleSetConfig,
} from "../qualification/rules";

export class LeadError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "VALIDATION_FAILED",
    message: string,
  ) {
    super(message);
    this.name = "LeadError";
  }
}

function stableHash(input: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(input), "utf8")
    .digest("hex");
}

function evidenceDedupeKey(row: {
  field: string;
  value: unknown;
  sourceUrl: string | null;
  excerpt: string | null;
}): string {
  return `${row.field}|${JSON.stringify(row.value)}|${row.sourceUrl ?? ""}|${row.excerpt ?? ""}`;
}

export interface RankedPlantItem {
  facilityId: string;
  accountId: string;
  accountName: string;
  leadId: string;
  industry: string;
  subIndustry: string | null;
  city: string | null;
  state: string | null;
  country: string;
  qualificationStatus: string;
  suitability: {
    score: number;
    rangeMax: number;
    coverage: number;
    band: string;
  };
  assessedAt: string;
}

export interface LeadListItem {
  id: string;
  accountId: string;
  accountName: string;
  domain: string | null;
  industry: string;
  subIndustry: string | null;
  hqCity: string | null;
  hqState: string | null;
  plantCity: string | null;
  plantState: string | null;
  qualificationStatus: string;
  effectiveStatus: string;
  priority: string;
  reasonCodes: string[];
  intentStatus: string;
  confidenceStatus: string;
  suitabilityScore: number | null;
  suitabilityCoverage: number | null;
  suitabilityBand: string | null;
  facilityId: string | null;
}

export function createResearchService(deps: {
  db: Database;
  audit: AuditService;
  webResearch: WebResearchProvider;
  llm: LlmProvider;
}) {
  const { db, audit, webResearch, llm } = deps;

  async function getActiveRuleSet(): Promise<RuleSetConfig> {
    const rows = await db
      .select({ version: ruleSets.version, config: ruleSets.config })
      .from(ruleSets)
      .where(eq(ruleSets.isActive, true))
      .limit(1);

    const row = rows[0];
    if (!row) return DEFAULT_RULE_SET_V0;
    return {
      ...DEFAULT_RULE_SET_V0,
      ...(row.config as Partial<RuleSetConfig>),
      version: row.version,
    };
  }

  async function findApolloExternalId(accountId: string): Promise<string | null> {
    const rows = await db
      .select({ externalId: sourceRecords.externalId })
      .from(sourceRecords)
      .where(
        and(
          eq(sourceRecords.accountId, accountId),
          eq(sourceRecords.recordType, "company"),
        ),
      )
      .orderBy(desc(sourceRecords.createdAt))
      .limit(1);
    return rows[0]?.externalId ?? null;
  }

  async function assessAndPersistAccount(
    accountId: string,
    campaignId: string | null,
    researchChecked: boolean,
  ): Promise<{ leadId: string; status: string; hasSuitability: boolean }> {
    const ruleSet = await getActiveRuleSet();
    const now = new Date();

    const [accountRow] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.id, accountId))
      .limit(1);
    if (!accountRow) {
      throw new LeadError("NOT_FOUND", "Account not found");
    }

    const facilityRows = await db
      .select()
      .from(facilities)
      .where(eq(facilities.accountId, accountId))
      .orderBy(facilities.createdAt);

    const facilityIds = facilityRows.map((f) => f.id);
    const evRows =
      facilityIds.length > 0
        ? await db
            .select()
            .from(evidence)
            .where(
              or(
                eq(evidence.accountId, accountId),
                inArray(evidence.facilityId, facilityIds),
              ),
            )
        : await db
            .select()
            .from(evidence)
            .where(eq(evidence.accountId, accountId));

    const items: EvidenceItem[] = evRows.map((e) => ({
      id: e.id,
      field: e.field,
      value: e.value,
      sourceType: e.sourceType,
      directness: e.directness as "direct" | "inferred",
      reviewStatus: e.reviewStatus as EvidenceItem["reviewStatus"],
      sourceUrl: e.sourceUrl,
      observedAt: e.observedAt,
    }));

    const assessed = assessCompany({
      evidence: items,
      researchChecked,
      config: ruleSet,
    });

    // Update conflicting status on newly detected conflicting sub_industry claims.
    if (assessed.conflictingEvidenceIds.length > 0) {
      await db
        .update(evidence)
        .set({ reviewStatus: "conflicting", updatedAt: now })
        .where(
          and(
            inArray(evidence.id, assessed.conflictingEvidenceIds),
            eq(evidence.reviewStatus, "unreviewed"),
          ),
        );
    }

    // Derive sub_industry on account if non-conflicting and present.
    const usableSub = items.filter(
      (e) =>
        e.field === "sub_industry" &&
        e.reviewStatus !== "rejected" &&
        e.reviewStatus !== "stale",
    );
    const distinctSubs = Array.from(
      new Set(usableSub.map((e) => String(e.value).trim().toLowerCase())),
    );
    if (distinctSubs.length === 1) {
      await db
        .update(accounts)
        .set({ subIndustry: distinctSubs[0]!, updatedAt: now })
        .where(eq(accounts.id, accountId));
    }

    const primaryFacility = facilityRows[0] ?? null;

    // Upsert leads row while keeping any existing human override intact.
    const existingLead = await db
      .select({
        id: leads.id,
        campaignId: leads.campaignId,
      })
      .from(leads)
      .where(eq(leads.accountId, accountId))
      .limit(1);

    let leadId: string;
    if (existingLead[0]) {
      leadId = existingLead[0].id;
      await db
        .update(leads)
        .set({
          facilityId: primaryFacility?.id ?? null,
          campaignId: existingLead[0].campaignId ?? campaignId,
          qualificationStatus: assessed.companyFit.status,
          priority: assessed.priority,
          updatedAt: now,
        })
        .where(eq(leads.id, leadId));
    } else {
      const inserted = await db
        .insert(leads)
        .values({
          accountId,
          facilityId: primaryFacility?.id ?? null,
          campaignId,
          qualificationStatus: assessed.companyFit.status,
          priority: assessed.priority,
        })
        .returning({ id: leads.id });
      leadId = inserted[0]!.id;
    }

    // Append-only lead_assessments rows.
    const toInsert: Array<typeof leadAssessments.$inferInsert> = [
      {
        leadId,
        facilityId: primaryFacility?.id ?? null,
        dimension: "company_fit",
        status: assessed.companyFit.status,
        score: null,
        coverage: null,
        reasonCodes: assessed.companyFit.reasonCodes,
        evidenceIds: assessed.companyFit.evidenceIds,
        missing: assessed.companyFit.missing,
        ruleSetVersion: assessed.ruleSetVersion,
        assessedAt: now,
      },
      {
        leadId,
        facilityId: primaryFacility?.id ?? null,
        dimension: "buying_intent",
        status: assessed.buyingIntent.status,
        score: null,
        coverage: null,
        reasonCodes: assessed.buyingIntent.reasonCodes,
        evidenceIds: assessed.buyingIntent.evidenceIds,
        missing: [],
        ruleSetVersion: assessed.ruleSetVersion,
        assessedAt: now,
      },
      {
        leadId,
        facilityId: primaryFacility?.id ?? null,
        dimension: "data_confidence",
        status: assessed.dataConfidence.status,
        score: null,
        coverage: null,
        reasonCodes: assessed.dataConfidence.reasonCodes,
        evidenceIds: assessed.dataConfidence.evidenceIds,
        missing: [],
        ruleSetVersion: assessed.ruleSetVersion,
        assessedAt: now,
      },
    ];

    if (assessed.suitability && primaryFacility) {
      toInsert.push({
        leadId,
        facilityId: primaryFacility.id,
        dimension: "pdm_suitability",
        status: assessed.suitability.band,
        score: String(assessed.suitability.score),
        coverage: String(assessed.suitability.coverage),
        factorBreakdown: assessed.suitability.factors.map((f) => ({
          factor: f.factor,
          weight: f.weight,
          state: f.state,
          points: f.points,
          directness: f.directness,
          detail: f.detail,
          evidenceIds: f.evidenceIds,
        })),
        reasonCodes: [assessed.suitability.band.toUpperCase()],
        evidenceIds: assessed.suitability.evidenceIds,
        missing: assessed.suitability.missing,
        ruleSetVersion: assessed.ruleSetVersion,
        assessedAt: now,
      });
    }

    await db.insert(leadAssessments).values(toInsert);

    return {
      leadId,
      status: assessed.companyFit.status,
      hasSuitability: Boolean(assessed.suitability && primaryFacility),
    };
  }

  return {
    async researchAccount(input: {
      accountId: string;
      campaignId: string | null;
    }): Promise<{
      ok: boolean;
      errorKind?:
        | "rate_limited"
        | "timeout"
        | "auth"
        | "quota"
        | "invalid_response"
        | "upstream";
      errorMessage?: string;
      retryAfterMs?: number;
      leadId?: string;
      status?: string;
    }> {
      const [account] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, input.accountId))
        .limit(1);

      if (!account) {
        return {
          ok: false,
          errorKind: "invalid_response",
          errorMessage: "Account not found",
        };
      }

      const externalId = await findApolloExternalId(account.id);
      const ctx = {
        domain: account.domain,
        providerId: externalId,
      };

      const exaOutcome = await webResearch.search(account.displayName, 5, ctx);
      if (!exaOutcome.ok) {
        return {
          ok: false,
          errorKind: exaOutcome.kind,
          errorMessage: exaOutcome.message,
          retryAfterMs: exaOutcome.retryAfterMs,
        };
      }

      const pages = exaOutcome.data;
      const now = new Date();
      let firstPageSourceRecordId: string | null = null;
      const pageTitleByUrl = new Map<string, string>();
      const sourceRecordByUrl = new Map<string, string>();

      for (const page of pages) {
        pageTitleByUrl.set(page.url, page.title);
        const payload = {
          id: page.id,
          url: page.url,
          title: page.title,
          publishedDate: page.publishedDate,
          text: page.text,
        };
        const payloadHash = stableHash(payload);
        const inserted = await db
          .insert(sourceRecords)
          .values({
            provider: webResearch.name,
            recordType: "page",
            externalId: page.id,
            payloadHash,
            payload,
            normalized: { url: page.url, title: page.title },
            sourceUrl: page.url,
            retrievedAt: now,
            campaignId: input.campaignId,
            accountId: account.id,
          })
          .onConflictDoNothing()
          .returning({ id: sourceRecords.id });

        let srId = inserted[0]?.id ?? null;
        if (!srId) {
          const [existing] = await db
            .select({ id: sourceRecords.id })
            .from(sourceRecords)
            .where(
              and(
                eq(sourceRecords.provider, webResearch.name),
                eq(sourceRecords.recordType, "page"),
                eq(sourceRecords.externalId, page.id),
                eq(sourceRecords.payloadHash, payloadHash),
              ),
            )
            .limit(1);
          srId = existing?.id ?? null;
        }
        if (srId) {
          sourceRecordByUrl.set(page.url, srId);
          if (!firstPageSourceRecordId) firstPageSourceRecordId = srId;
        }
      }

      const llmOutcome = await llm.extractClaims(pages, ctx);
      if (!llmOutcome.ok) {
        return {
          ok: false,
          errorKind: llmOutcome.kind,
          errorMessage: llmOutcome.message,
          retryAfterMs: llmOutcome.retryAfterMs,
        };
      }

      const claims = llmOutcome.data.claims;

      // Ensure facility row exists when facility_location claims are present.
      const locationClaims = claims.filter((c) => c.field === "facility_location");
      const mfgActivityClaim = claims.find(
        (c) => c.field === "manufacturing_activity",
      );
      let primaryFacilityId: string | null = null;

      if (locationClaims.length > 0) {
        const parsedLoc = parseFacilityLocation(String(locationClaims[0]!.value));
        const existingFacilities = await db
          .select()
          .from(facilities)
          .where(eq(facilities.accountId, account.id));

        const matched = existingFacilities.find(
          (f) =>
            (f.city ?? "").toLowerCase() === (parsedLoc.city ?? "").toLowerCase() &&
            (f.state ?? "").toLowerCase() === (parsedLoc.state ?? "").toLowerCase(),
        );

        if (matched) {
          primaryFacilityId = matched.id;
          if (!matched.activity && mfgActivityClaim) {
            await db
              .update(facilities)
              .set({
                activity: String(mfgActivityClaim.value),
                updatedAt: now,
              })
              .where(eq(facilities.id, matched.id));
          }
        } else {
          const [insertedFacility] = await db
            .insert(facilities)
            .values({
              accountId: account.id,
              name: parsedLoc.city
                ? `${account.displayName} — ${parsedLoc.city} Plant`
                : `${account.displayName} Plant`,
              city: parsedLoc.city,
              state: parsedLoc.state,
              country: parsedLoc.country,
              activity: mfgActivityClaim ? String(mfgActivityClaim.value) : null,
              status: "operating",
            })
            .returning({ id: facilities.id });
          primaryFacilityId = insertedFacility!.id;
        }
      }

      // Preload existing evidence keys so re-researching adds zero duplicates.
      const existingEvRows = primaryFacilityId
        ? await db
            .select()
            .from(evidence)
            .where(
              sql`${evidence.accountId} = ${account.id} OR ${evidence.facilityId} = ${primaryFacilityId}`,
            )
        : await db
            .select()
            .from(evidence)
            .where(eq(evidence.accountId, account.id));

      const existingKeys = new Set(
        existingEvRows.map((row) =>
          evidenceDedupeKey({
            field: row.field,
            value: row.value,
            sourceUrl: row.sourceUrl,
            excerpt: row.excerpt,
          }),
        ),
      );

      // Determine pre-insert conflicts across combined claims.
      const conflictCheck = detectEvidenceConflicts(
        claims.map((c, idx) => ({
          id: String(idx),
          field: c.field,
          value: c.value,
          sourceType: c.sourceType,
          directness: c.directness,
          reviewStatus: "unreviewed",
        })),
      );
      const conflictIndexSet = new Set(conflictCheck.conflictingIds);

      const facilityFields = new Set([
        "facility_location",
        "asset_class",
        "continuous_operation",
        "scale_employees",
        "monitoring_system",
        "maintenance_signal",
      ]);

      const assetEvidenceToLink: Array<{ assetClass: string; evidenceId: string }> =
        [];

      for (let i = 0; i < claims.length; i++) {
        const claim = claims[i]!;
        const key = evidenceDedupeKey({
          field: claim.field,
          value: claim.value,
          sourceUrl: claim.sourceUrl,
          excerpt: claim.excerpt,
        });
        if (existingKeys.has(key)) continue;

        const targetFacilityId =
          primaryFacilityId && facilityFields.has(claim.field)
            ? primaryFacilityId
            : null;

        const confidence =
          claim.directness === "direct" &&
          (claim.sourceType === "official_website" ||
            claim.sourceType === "government")
            ? "high"
            : claim.directness === "direct"
              ? "medium"
              : "low";

        const [insertedEv] = await db
          .insert(evidence)
          .values({
            accountId: targetFacilityId ? null : account.id,
            facilityId: targetFacilityId,
            field: claim.field,
            value: claim.value,
            sourceType: claim.sourceType,
            sourceUrl: claim.sourceUrl,
            pageTitle: pageTitleByUrl.get(claim.sourceUrl) ?? null,
            excerpt: claim.excerpt,
            directness: claim.directness,
            confidence,
            reviewStatus: conflictIndexSet.has(String(i))
              ? "conflicting"
              : "unreviewed",
            retrievedAt: now,
            sourceRecordId:
              sourceRecordByUrl.get(claim.sourceUrl) ?? firstPageSourceRecordId,
            extractionMeta: {
              model: llmOutcome.data.model,
              promptVersion: llmOutcome.data.promptVersion,
              schemaVersion: llmOutcome.data.schemaVersion,
            },
          })
          .returning({ id: evidence.id });

        existingKeys.add(key);

        if (claim.field === "asset_class" && primaryFacilityId && insertedEv) {
          assetEvidenceToLink.push({
            assetClass: String(claim.value).trim(),
            evidenceId: insertedEv.id,
          });
        }
      }

      if (primaryFacilityId && assetEvidenceToLink.length > 0) {
        await db
          .insert(facilityAssets)
          .values(
            assetEvidenceToLink.map((a) => ({
              facilityId: primaryFacilityId!,
              assetClass: a.assetClass,
              evidenceId: a.evidenceId,
            })),
          )
          .onConflictDoNothing();
      }

      const assessed = await assessAndPersistAccount(
        account.id,
        input.campaignId,
        true,
      );

      return { ok: true, leadId: assessed.leadId, status: assessed.status };
    },

    async reassessLead(leadId: string, userId: string) {
      const [lead] = await db
        .select()
        .from(leads)
        .where(eq(leads.id, leadId))
        .limit(1);
      if (!lead) {
        throw new LeadError("NOT_FOUND", "Lead not found");
      }

      const assessed = await assessAndPersistAccount(
        lead.accountId,
        lead.campaignId,
        true,
      );

      await audit.record({
        actorType: "user",
        actorId: userId,
        action: "lead.reassessed",
        entityType: "lead",
        entityId: leadId,
        changes: { status: assessed.status },
      });

      return this.getLeadDetail(leadId);
    },

    async listRankedPlants(filters: {
      industry?: string;
      state?: string;
      band?: string;
      minCoverage?: number;
    }): Promise<RankedPlantItem[]> {
      // Latest pdm_suitability assessment per facility (scored only; not_fit/incomplete/conflicting have no row).
      const rows = await db.execute(sql`
        SELECT DISTINCT ON (la.facility_id)
          la.facility_id,
          la.lead_id,
          la.status AS band,
          la.score::float AS score,
          la.coverage::float AS coverage,
          la.assessed_at,
          f.city,
          f.state,
          f.country,
          a.id AS account_id,
          a.display_name AS account_name,
          a.industry,
          a.sub_industry,
          l.qualification_status
        FROM lead_assessments la
        INNER JOIN facilities f ON f.id = la.facility_id
        INNER JOIN accounts a ON a.id = f.account_id
        INNER JOIN leads l ON l.id = la.lead_id
        WHERE la.dimension = 'pdm_suitability'
          AND la.facility_id IS NOT NULL
          AND a.merged_into_id IS NULL
          AND l.qualification_status IN ('qualified', 'needs_review')
        ORDER BY la.facility_id, la.assessed_at DESC
      `);

      const typed = rows.rows as Array<{
        facility_id: string;
        lead_id: string;
        band: string;
        score: number;
        coverage: number;
        assessed_at: string | Date;
        city: string | null;
        state: string | null;
        country: string;
        account_id: string;
        account_name: string;
        industry: string;
        sub_industry: string | null;
        qualification_status: string;
      }>;

      return typed
        .map((row) => {
          const score = Number(row.score ?? 0);
          const coverage = Number(row.coverage ?? 0);
          return {
            facilityId: row.facility_id,
            accountId: row.account_id,
            accountName: row.account_name,
            leadId: row.lead_id,
            industry: row.industry,
            subIndustry: row.sub_industry,
            city: row.city,
            state: row.state,
            country: row.country,
            qualificationStatus: row.qualification_status,
            suitability: {
              score,
              rangeMax: score + (100 - coverage),
              coverage,
              band: row.band,
            },
            assessedAt:
              row.assessed_at instanceof Date
                ? row.assessed_at.toISOString()
                : String(row.assessed_at),
          };
        })
        .filter((item) => {
          if (filters.industry && item.industry !== filters.industry) return false;
          if (
            filters.state &&
            (item.state ?? "").toLowerCase() !== filters.state.toLowerCase()
          ) {
            return false;
          }
          if (filters.band && item.suitability.band !== filters.band) return false;
          if (
            filters.minCoverage !== undefined &&
            item.suitability.coverage < filters.minCoverage
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (b.suitability.score !== a.suitability.score) {
            return b.suitability.score - a.suitability.score;
          }
          return b.suitability.coverage - a.suitability.coverage;
        });
    },

    async getFacilityAssessment(facilityId: string) {
      const [facility] = await db
        .select({
          id: facilities.id,
          name: facilities.name,
          city: facilities.city,
          state: facilities.state,
          country: facilities.country,
          activity: facilities.activity,
          accountId: accounts.id,
          accountName: accounts.displayName,
          industry: accounts.industry,
          subIndustry: accounts.subIndustry,
        })
        .from(facilities)
        .innerJoin(accounts, eq(facilities.accountId, accounts.id))
        .where(eq(facilities.id, facilityId))
        .limit(1);

      if (!facility) {
        throw new LeadError("NOT_FOUND", "Facility not found");
      }

      const [latest] = await db
        .select()
        .from(leadAssessments)
        .where(
          and(
            eq(leadAssessments.facilityId, facilityId),
            eq(leadAssessments.dimension, "pdm_suitability"),
          ),
        )
        .orderBy(desc(leadAssessments.assessedAt))
        .limit(1);

      const assets = await db
        .select({
          id: facilityAssets.id,
          assetClass: facilityAssets.assetClass,
          evidenceId: facilityAssets.evidenceId,
        })
        .from(facilityAssets)
        .where(eq(facilityAssets.facilityId, facilityId));

      const evRows = await db
        .select()
        .from(evidence)
        .where(eq(evidence.facilityId, facilityId))
        .orderBy(evidence.field);

      return {
        facility,
        assets,
        suitability: latest
          ? {
              score: Number(latest.score ?? 0),
              rangeMax:
                Number(latest.score ?? 0) + (100 - Number(latest.coverage ?? 0)),
              coverage: Number(latest.coverage ?? 0),
              band: latest.status,
              factors: latest.factorBreakdown ?? [],
              missing: latest.missing,
              ruleSetVersion: latest.ruleSetVersion,
              assessedAt: latest.assessedAt.toISOString(),
            }
          : null,
        evidence: evRows.map((e) => ({
          id: e.id,
          field: e.field,
          value: e.value,
          sourceType: e.sourceType,
          sourceUrl: e.sourceUrl,
          pageTitle: e.pageTitle,
          excerpt: e.excerpt,
          directness: e.directness,
          confidence: e.confidence,
          reviewStatus: e.reviewStatus,
          retrievedAt: e.retrievedAt.toISOString(),
        })),
      };
    },

    async listLeads(filters: {
      status?: string;
      priority?: string;
      industry?: string;
      state?: string;
      q?: string;
    }): Promise<LeadListItem[]> {
      const leadRows = await db
        .select({
          id: leads.id,
          accountId: accounts.id,
          accountName: accounts.displayName,
          domain: accounts.domain,
          industry: accounts.industry,
          subIndustry: accounts.subIndustry,
          hqCity: accounts.hqCity,
          hqState: accounts.hqState,
          qualificationStatus: leads.qualificationStatus,
          overrideStatus: leads.overrideStatus,
          priority: leads.priority,
          facilityId: leads.facilityId,
          plantCity: facilities.city,
          plantState: facilities.state,
        })
        .from(leads)
        .innerJoin(accounts, eq(leads.accountId, accounts.id))
        .leftJoin(facilities, eq(leads.facilityId, facilities.id))
        .where(isNull(accounts.mergedIntoId))
        .orderBy(leads.priority, accounts.displayName)
        .limit(200);

      if (leadRows.length === 0) return [];

      const leadIds = leadRows.map((l) => l.id);
      const idList = sql.join(
        leadIds.map((id) => sql`${id}::uuid`),
        sql`, `,
      );
      const assessmentRows = await db.execute(sql`
        SELECT DISTINCT ON (lead_id, dimension)
          lead_id,
          dimension,
          status,
          score::float AS score,
          coverage::float AS coverage,
          reason_codes
        FROM lead_assessments
        WHERE lead_id IN (${idList})
        ORDER BY lead_id, dimension, assessed_at DESC
      `);

      const byLead = new Map<
        string,
        Record<
          string,
          { status: string; score: number | null; coverage: number | null; reasonCodes: string[] }
        >
      >();
      for (const r of assessmentRows.rows as Array<{
        lead_id: string;
        dimension: string;
        status: string;
        score: number | null;
        coverage: number | null;
        reason_codes: string[];
      }>) {
        const entry = byLead.get(r.lead_id) ?? {};
        entry[r.dimension] = {
          status: r.status,
          score: r.score === null ? null : Number(r.score),
          coverage: r.coverage === null ? null : Number(r.coverage),
          reasonCodes: r.reason_codes ?? [],
        };
        byLead.set(r.lead_id, entry);
      }

      const q = filters.q?.trim().toLowerCase();

      return leadRows
        .map((row): LeadListItem => {
          const dims = byLead.get(row.id) ?? {};
          const suit = dims.pdm_suitability;
          return {
            id: row.id,
            accountId: row.accountId,
            accountName: row.accountName,
            domain: row.domain,
            industry: row.industry,
            subIndustry: row.subIndustry,
            hqCity: row.hqCity,
            hqState: row.hqState,
            plantCity: row.plantCity,
            plantState: row.plantState,
            qualificationStatus: row.qualificationStatus,
            effectiveStatus: row.overrideStatus ?? row.qualificationStatus,
            priority: row.priority,
            reasonCodes: dims.company_fit?.reasonCodes ?? [],
            intentStatus: dims.buying_intent?.status ?? "unknown",
            confidenceStatus: dims.data_confidence?.status ?? "unknown",
            suitabilityScore: suit?.score ?? null,
            suitabilityCoverage: suit?.coverage ?? null,
            suitabilityBand: suit?.status ?? null,
            facilityId: row.facilityId,
          };
        })
        .filter((item) => {
          if (filters.status && item.effectiveStatus !== filters.status) return false;
          if (filters.priority && item.priority !== filters.priority) return false;
          if (filters.industry && item.industry !== filters.industry) return false;
          if (filters.state) {
            const target = filters.state.toLowerCase();
            if ((item.plantState ?? "").toLowerCase() !== target) return false;
          }
          if (q) {
            const haystack = `${item.accountName} ${item.domain ?? ""} ${item.subIndustry ?? ""} ${item.plantCity ?? ""}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });
    },

    async getLeadDetail(leadId: string) {
      const [row] = await db
        .select({
          id: leads.id,
          qualificationStatus: leads.qualificationStatus,
          overrideStatus: leads.overrideStatus,
          overrideReason: leads.overrideReason,
          priority: leads.priority,
          facilityId: leads.facilityId,
          accountId: accounts.id,
          accountName: accounts.displayName,
          domain: accounts.domain,
          industry: accounts.industry,
          subIndustry: accounts.subIndustry,
          hqCity: accounts.hqCity,
          hqState: accounts.hqState,
          hqCountry: accounts.hqCountry,
        })
        .from(leads)
        .innerJoin(accounts, eq(leads.accountId, accounts.id))
        .where(eq(leads.id, leadId))
        .limit(1);

      if (!row) {
        throw new LeadError("NOT_FOUND", "Lead not found");
      }

      const facilityRows = await db
        .select()
        .from(facilities)
        .where(eq(facilities.accountId, row.accountId))
        .orderBy(facilities.createdAt);

      const facilityIds = facilityRows.map((f) => f.id);
      const evRows =
        facilityIds.length > 0
          ? await db
              .select()
              .from(evidence)
              .where(
                or(
                  eq(evidence.accountId, row.accountId),
                  inArray(evidence.facilityId, facilityIds),
                ),
              )
              .orderBy(evidence.field)
          : await db
              .select()
              .from(evidence)
              .where(eq(evidence.accountId, row.accountId))
              .orderBy(evidence.field);

      const assets =
        facilityIds.length > 0
          ? await db
              .select()
              .from(facilityAssets)
              .where(inArray(facilityAssets.facilityId, facilityIds))
          : [];

      const assessmentRows = await db.execute(sql`
        SELECT DISTINCT ON (dimension)
          dimension,
          status,
          score::float AS score,
          coverage::float AS coverage,
          factor_breakdown,
          reason_codes,
          evidence_ids,
          missing,
          rule_set_version,
          assessed_at
        FROM lead_assessments
        WHERE lead_id = ${leadId}
        ORDER BY dimension, assessed_at DESC
      `);

      const assessments: Record<string, unknown> = {};
      for (const a of assessmentRows.rows as Array<{
        dimension: string;
        status: string;
        score: number | null;
        coverage: number | null;
        factor_breakdown: Array<Record<string, unknown>> | null;
        reason_codes: string[];
        evidence_ids: string[];
        missing: string[];
        rule_set_version: string;
        assessed_at: string | Date;
      }>) {
        const key =
          a.dimension === "company_fit"
            ? "companyFit"
            : a.dimension === "buying_intent"
              ? "buyingIntent"
              : a.dimension === "data_confidence"
                ? "dataConfidence"
                : a.dimension === "pdm_suitability"
                  ? "pdmSuitability"
                  : a.dimension;
        assessments[key] = {
          status: a.status,
          score: a.score === null ? null : Number(a.score),
          rangeMax:
            a.score === null || a.coverage === null
              ? null
              : Number(a.score) + (100 - Number(a.coverage)),
          coverage: a.coverage === null ? null : Number(a.coverage),
          factors: a.factor_breakdown ?? [],
          reasonCodes: a.reason_codes ?? [],
          evidenceIds: a.evidence_ids ?? [],
          missing: a.missing ?? [],
          ruleSetVersion: a.rule_set_version,
          assessedAt:
            a.assessed_at instanceof Date
              ? a.assessed_at.toISOString()
              : String(a.assessed_at),
        };
      }

      return {
        id: row.id,
        account: {
          id: row.accountId,
          displayName: row.accountName,
          domain: row.domain,
          industry: row.industry,
          subIndustry: row.subIndustry,
          hqCity: row.hqCity,
          hqState: row.hqState,
          hqCountry: row.hqCountry,
        },
        qualificationStatus: row.qualificationStatus,
        overrideStatus: row.overrideStatus,
        overrideReason: row.overrideReason,
        priority: row.priority,
        provisional: true,
        facilities: facilityRows.map((f) => ({
          id: f.id,
          name: f.name,
          city: f.city,
          state: f.state,
          country: f.country,
          activity: f.activity,
          status: f.status,
          assets: assets
            .filter((a) => a.facilityId === f.id)
            .map((a) => ({
              id: a.id,
              assetClass: a.assetClass,
              evidenceId: a.evidenceId,
            })),
        })),
        assessments,
        evidence: evRows.map((e) => ({
          id: e.id,
          field: e.field,
          value: e.value,
          sourceType: e.sourceType,
          sourceUrl: e.sourceUrl,
          pageTitle: e.pageTitle,
          excerpt: e.excerpt,
          directness: e.directness,
          confidence: e.confidence,
          reviewStatus: e.reviewStatus,
          reviewReason: e.reviewReason,
          retrievedAt: e.retrievedAt.toISOString(),
        })),
      };
    },
  };
}

export type ResearchService = ReturnType<typeof createResearchService>;
