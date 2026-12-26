import crypto from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "@/db";
import {
  accounts,
  campaignAccounts,
  discoveryCampaigns,
  discoveryJobs,
  leads,
  possibleDuplicates,
  providerUsage,
  sourceRecords,
} from "@/db/schema";
import type { CreateCampaignInput } from "@/lib/schemas/campaigns";
import type { AuditService } from "../audit/service";
import type { ContactsService } from "../contacts/service";
import {
  buildAdvisoryLockKeys,
  decideAccountMatch,
  normalizeCompanyName,
  normalizeDomain,
  normalizeIndustry,
  normalizePlace,
  POSSIBLE_DUPLICATE_NAME_THRESHOLD,
  type MatchCandidate,
} from "../dedup/normalize";
import type {
  CompanyDiscoveryProvider,
  ProviderErrorKind,
  RawCompany,
} from "../providers/types";
import type { ResearchService } from "../research/service";

const RETRYABLE_ERRORS = new Set<ProviderErrorKind>([
  "rate_limited",
  "timeout",
  "upstream",
]);

const STALE_LOCK_MS = 2 * 60 * 1000;

export class CampaignError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "INVALID_STATE" | "VALIDATION_FAILED",
    message: string,
  ) {
    super(message);
    this.name = "CampaignError";
  }
}

export interface CampaignJobCounts {
  pending: number;
  queued: number;
  running: number;
  retrying: number;
  succeeded: number;
  failed: number;
  cancelled: number;
}

export interface CampaignResultCounts {
  discovered: number;
  newAccounts: number;
  linkedAccounts: number;
  possibleDuplicates: number;
}

export interface CampaignSummary {
  id: string;
  name: string;
  country: string;
  industry: "steel" | "automobile" | "textile";
  status: string;
  stopReason: string | null;
  sources: string[];
  maxCompanies: number;
  maxProviderCalls: number;
  providerCallsUsed: number;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  jobs: CampaignJobCounts;
  results: CampaignResultCounts;
}

function stablePayloadHash(payload: Record<string, unknown>): string {
  const keys = Object.keys(payload).sort();
  const ordered: Record<string, unknown> = {};
  for (const key of keys) {
    ordered[key] = payload[key];
  }
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(ordered), "utf8")
    .digest("hex");
}

function makeEmptyJobCounts(): CampaignJobCounts {
  return {
    pending: 0,
    queued: 0,
    running: 0,
    retrying: 0,
    succeeded: 0,
    failed: 0,
    cancelled: 0,
  };
}

function computeBackoffMs(attempt: number, retryAfterMs?: number): number {
  if (retryAfterMs && retryAfterMs > 0) {
    return Math.min(retryAfterMs, 60_000);
  }
  const base = Math.min(1000 * 2 ** Math.max(0, attempt - 1), 30_000);
  const jitter = Math.floor(Math.random() * 500);
  return base + jitter;
}

interface ClaimedJobRow {
  id: string;
  campaign_id: string;
  account_id: string | null;
  job_type: string;
  provider: string | null;
  idempotency_key: string;
  payload: Record<string, unknown> | null;
  attempts: number;
  max_attempts: number;
}

export function createCampaignService(deps: {
  db: Database;
  audit: AuditService;
  provider: CompanyDiscoveryProvider;
  research?: ResearchService;
  contacts?: ContactsService;
}) {
  const { db, audit, provider, research, contacts } = deps;

  async function getCampaignSummary(campaignId: string): Promise<CampaignSummary> {
    const rows = await db
      .select()
      .from(discoveryCampaigns)
      .where(eq(discoveryCampaigns.id, campaignId))
      .limit(1);

    const campaign = rows[0];
    if (!campaign) {
      throw new CampaignError("NOT_FOUND", "Campaign not found");
    }

    const jobRows = await db
      .select({
        status: discoveryJobs.status,
        count: sql<number>`count(*)::int`,
      })
      .from(discoveryJobs)
      .where(eq(discoveryJobs.campaignId, campaignId))
      .groupBy(discoveryJobs.status);

    const jobs = makeEmptyJobCounts();
    for (const row of jobRows) {
      if (row.status in jobs) {
        jobs[row.status as keyof CampaignJobCounts] = row.count;
      }
    }

    const resultRows = await db
      .select({
        matchState: campaignAccounts.matchState,
        count: sql<number>`count(*)::int`,
      })
      .from(campaignAccounts)
      .where(eq(campaignAccounts.campaignId, campaignId))
      .groupBy(campaignAccounts.matchState);

    const results: CampaignResultCounts = {
      discovered: 0,
      newAccounts: 0,
      linkedAccounts: 0,
      possibleDuplicates: 0,
    };

    for (const row of resultRows) {
      results.discovered += row.count;
      if (row.matchState === "new") results.newAccounts = row.count;
      if (row.matchState === "linked") results.linkedAccounts = row.count;
      if (row.matchState === "possible_duplicate") {
        results.possibleDuplicates = row.count;
      }
    }

    return {
      id: campaign.id,
      name: campaign.name,
      country: campaign.country,
      industry: campaign.industry as CampaignSummary["industry"],
      status: campaign.status,
      stopReason: campaign.stopReason,
      sources: campaign.sources,
      maxCompanies: campaign.maxCompanies,
      maxProviderCalls: campaign.maxProviderCalls,
      providerCallsUsed: campaign.providerCallsUsed,
      startedAt: campaign.startedAt?.toISOString() ?? null,
      finishedAt: campaign.finishedAt?.toISOString() ?? null,
      createdAt: campaign.createdAt.toISOString(),
      jobs,
      results,
    };
  }

  async function reserveProviderCall(campaignId: string): Promise<boolean> {
    const updated = await db
      .update(discoveryCampaigns)
      .set({
        providerCallsUsed: sql`${discoveryCampaigns.providerCallsUsed} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(discoveryCampaigns.id, campaignId),
          sql`${discoveryCampaigns.providerCallsUsed} < ${discoveryCampaigns.maxProviderCalls}`,
        ),
      )
      .returning({ id: discoveryCampaigns.id });

    return updated.length > 0;
  }

  async function saveOrLinkCompany(
    campaignId: string,
    raw: RawCompany,
    maxCompanies: number,
  ): Promise<{ accountId: string; matchState: "new" | "linked" | "possible_duplicate"; domain: string | null } | null> {
    const normalizedName = normalizeCompanyName(raw.name);
    const domain = normalizeDomain(raw.domain ?? raw.websiteUrl);
    const cin = null; // Apollo mock search/enrich does not provide CIN.
    const hqCity = normalizePlace(raw.hqCity);
    const hqState = normalizePlace(raw.hqState);
    const hqCountry = normalizePlace(raw.hqCountry);
    const industry = normalizeIndustry(raw.industry);
    const payloadHash = stablePayloadHash(raw.rawPayload);
    const now = new Date();

    return db.transaction(async (tx) => {
      // Sorted advisory locks prevent race conditions across concurrent workers.
      const lockKeys = buildAdvisoryLockKeys({ cin, domain, normalizedName });
      for (const key of lockKeys) {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key}))`);
      }

      // Check if this exact campaign already linked this provider org via source_records.
      const existingSource = await tx
        .select({
          id: sourceRecords.id,
          accountId: sourceRecords.accountId,
        })
        .from(sourceRecords)
        .where(
          and(
            eq(sourceRecords.provider, raw.provider),
            eq(sourceRecords.recordType, "company"),
            eq(sourceRecords.externalId, raw.externalId),
          ),
        )
        .orderBy(desc(sourceRecords.createdAt))
        .limit(1);

      const knownAccountId = existingSource[0]?.accountId ?? null;

      // Check if campaign already has this account linked before enforcing maxCompanies.
      if (knownAccountId) {
        const alreadyInCampaign = await tx
          .select({ id: campaignAccounts.id })
          .from(campaignAccounts)
          .where(
            and(
              eq(campaignAccounts.campaignId, campaignId),
              eq(campaignAccounts.accountId, knownAccountId),
            ),
          )
          .limit(1);

        if (alreadyInCampaign.length > 0) {
          return {
            accountId: knownAccountId,
            matchState: "linked" as const,
            domain,
          };
        }
      }

      // Enforce per-campaign maxCompanies limit on newly linked accounts.
      const countRows = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(campaignAccounts)
        .where(eq(campaignAccounts.campaignId, campaignId));
      if ((countRows[0]?.count ?? 0) >= maxCompanies) {
        return null;
      }

      let accountId: string;
      let matchState: "new" | "linked" | "possible_duplicate";

      if (knownAccountId) {
        // Re-running the same provider org (including no-domain orgs) links directly.
        accountId = knownAccountId;
        matchState = "linked";
      } else {
        // Query candidate accounts using exact domain/name or pg_trgm similarity.
        const candidateRows = await tx.execute(sql`
          SELECT
            id,
            normalized_name,
            domain,
            cin,
            hq_state,
            hq_city,
            similarity(normalized_name, ${normalizedName})::float AS sim
          FROM accounts
          WHERE merged_into_id IS NULL
            AND (
              (${domain}::text IS NOT NULL AND domain = ${domain})
              OR normalized_name = ${normalizedName}
              OR similarity(normalized_name, ${normalizedName}) >= ${POSSIBLE_DUPLICATE_NAME_THRESHOLD}
            )
          LIMIT 25
        `);

        const candidates: MatchCandidate[] = (
          candidateRows.rows as Array<{
            id: string;
            normalized_name: string;
            domain: string | null;
            cin: string | null;
            hq_state: string | null;
            hq_city: string | null;
            sim: number;
          }>
        ).map((row) => ({
          id: row.id,
          normalizedName: row.normalized_name,
          domain: row.domain,
          cin: row.cin,
          hqState: row.hq_state,
          hqCity: row.hq_city,
          similarity: Number(row.sim),
        }));

        const decision = decideAccountMatch(
          { normalizedName, domain, cin, hqState, hqCity },
          candidates,
        );

        if (decision.kind === "auto_link") {
          accountId = decision.targetId;
          matchState = "linked";
        } else {
          const insertedAccount = await tx
            .insert(accounts)
            .values({
              displayName: raw.name,
              normalizedName,
              domain,
              cin,
              industry,
              sourceIndustryCode: raw.industry,
              hqCountry,
              hqState,
              hqCity,
              operatingStatus: "unknown",
            })
            .returning({ id: accounts.id });

          accountId = insertedAccount[0]!.id;

          if (decision.kind === "review") {
            matchState = "possible_duplicate";
            await tx
              .insert(possibleDuplicates)
              .values({
                entityType: "account",
                recordAId: decision.targetId,
                recordBId: accountId,
                signals: {
                  reason: decision.reason,
                  provider: raw.provider,
                  domain,
                  normalizedName,
                },
                similarity: String(Number(decision.similarity.toFixed(4))),
                status: "open",
              })
              .onConflictDoNothing();
          } else {
            matchState = "new";
          }
        }
      }

      // Insert source record (deduped by provider + record_type + external_id + payload_hash).
      await tx
        .insert(sourceRecords)
        .values({
          provider: raw.provider,
          recordType: "company",
          externalId: raw.externalId,
          payloadHash,
          payload: raw.rawPayload,
          normalized: {
            displayName: raw.name,
            normalizedName,
            domain,
            industry,
            hqCity,
            hqState,
            hqCountry,
          },
          sourceUrl: raw.sourceUrl,
          retrievedAt: now,
          campaignId,
          accountId,
        })
        .onConflictDoNothing();

      const sourceRecordRow = await tx
        .select({ id: sourceRecords.id })
        .from(sourceRecords)
        .where(
          and(
            eq(sourceRecords.provider, raw.provider),
            eq(sourceRecords.recordType, "company"),
            eq(sourceRecords.externalId, raw.externalId),
            eq(sourceRecords.payloadHash, payloadHash),
          ),
        )
        .limit(1);

      await tx
        .insert(campaignAccounts)
        .values({
          campaignId,
          accountId,
          sourceRecordId: sourceRecordRow[0]?.id ?? null,
          matchState,
        })
        .onConflictDoNothing();

      return { accountId, matchState, domain };
    });
  }

  async function finalizeCampaignIfDone(campaignId: string): Promise<void> {
    const campaignRows = await db
      .select({ status: discoveryCampaigns.status })
      .from(discoveryCampaigns)
      .where(eq(discoveryCampaigns.id, campaignId))
      .limit(1);
    const campaign = campaignRows[0];
    if (!campaign || campaign.status === "cancelled") return;

    const summary = await getCampaignSummary(campaignId);
    const openJobs =
      summary.jobs.pending +
      summary.jobs.queued +
      summary.jobs.running +
      summary.jobs.retrying;

    if (openJobs > 0) return;

    let finalStatus: "completed" | "completed_with_errors" | "failed";
    if (summary.jobs.failed > 0 && summary.results.discovered > 0) {
      finalStatus = "completed_with_errors";
    } else if (summary.jobs.failed > 0 && summary.results.discovered === 0) {
      finalStatus = "failed";
    } else {
      finalStatus = "completed";
    }

    await db
      .update(discoveryCampaigns)
      .set({
        status: finalStatus,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(discoveryCampaigns.id, campaignId));
  }

  async function handleDiscoverJob(
    job: ClaimedJobRow,
    campaign: typeof discoveryCampaigns.$inferSelect,
  ): Promise<void> {
    const reserved = await reserveProviderCall(campaign.id);
    if (!reserved) {
      await db
        .update(discoveryCampaigns)
        .set({ stopReason: "budget_exhausted", updatedAt: new Date() })
        .where(eq(discoveryCampaigns.id, campaign.id));
      await db
        .update(discoveryJobs)
        .set({
          status: "cancelled",
          errorKind: "quota",
          errorMessage: "Campaign provider call budget exhausted",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const cursor =
      typeof job.payload?.cursor === "string" ? job.payload.cursor : "1";
    const startMs = Date.now();
    const outcome = await provider.searchCompanies(
      {
        industry: campaign.industry as "steel" | "automobile" | "textile",
        country: campaign.country,
      },
      cursor,
    );
    const durationMs = Date.now() - startMs;

    await db.insert(providerUsage).values({
      provider: provider.name,
      operation: "organization_search",
      campaignId: campaign.id,
      jobId: job.id,
      units: outcome.ok ? (outcome.usage.units ?? 1) : 1,
      requestId: outcome.ok ? (outcome.usage.requestId ?? null) : null,
      outcome: outcome.ok ? "ok" : outcome.kind,
      durationMs,
    });

    if (!outcome.ok) {
      const canRetry =
        RETRYABLE_ERRORS.has(outcome.kind) && job.attempts < job.max_attempts;
      await db
        .update(discoveryJobs)
        .set({
          status: canRetry ? "retrying" : "failed",
          nextRunAt: canRetry
            ? new Date(Date.now() + computeBackoffMs(job.attempts, outcome.retryAfterMs))
            : null,
          errorKind: outcome.kind,
          errorMessage: outcome.message ?? outcome.kind,
          lockedAt: null,
          lockedBy: null,
          finishedAt: canRetry ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const jobsToQueue: Array<typeof discoveryJobs.$inferInsert> = [];
    let hitLimit = false;
    for (const raw of outcome.data.items) {
      const saved = await saveOrLinkCompany(
        campaign.id,
        raw,
        campaign.maxCompanies,
      );
      if (!saved) {
        hitLimit = true;
        break;
      }

      if (saved.domain) {
        jobsToQueue.push({
          campaignId: campaign.id,
          accountId: saved.accountId,
          jobType: "enrich_company",
          provider: provider.name,
          idempotencyKey: `enrich_company:${campaign.id}:${saved.domain}:${provider.name}:1`,
          payload: { domain: saved.domain },
          status: "queued",
        });
      }

      if (research) {
        jobsToQueue.push({
          campaignId: campaign.id,
          accountId: saved.accountId,
          jobType: "research_company",
          provider: "mock_exa",
          idempotencyKey: `research_company:${campaign.id}:${saved.accountId}:mock_exa:1`,
          payload: { domain: saved.domain },
          status: "queued",
        });
      }
    }

    if (outcome.data.nextCursor && !hitLimit) {
      jobsToQueue.push({
        campaignId: campaign.id,
        jobType: "discover_companies",
        provider: provider.name,
        idempotencyKey: `discover_companies:${campaign.id}:all:${provider.name}:${outcome.data.nextCursor}`,
        payload: { cursor: outcome.data.nextCursor },
        status: "queued",
      });
    }

    if (jobsToQueue.length > 0) {
      await db.insert(discoveryJobs).values(jobsToQueue).onConflictDoNothing();
    }

    await db
      .update(discoveryJobs)
      .set({
        status: "succeeded",
        lockedAt: null,
        lockedBy: null,
        errorKind: null,
        errorMessage: null,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(discoveryJobs.id, job.id));
  }

  async function handleEnrichJob(
    job: ClaimedJobRow,
    campaign: typeof discoveryCampaigns.$inferSelect,
  ): Promise<void> {
    const domain =
      typeof job.payload?.domain === "string" ? job.payload.domain : null;
    if (!domain || !job.account_id) {
      await db
        .update(discoveryJobs)
        .set({
          status: "succeeded",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const reserved = await reserveProviderCall(campaign.id);
    if (!reserved) {
      await db
        .update(discoveryCampaigns)
        .set({ stopReason: "budget_exhausted", updatedAt: new Date() })
        .where(eq(discoveryCampaigns.id, campaign.id));
      await db
        .update(discoveryJobs)
        .set({
          status: "cancelled",
          errorKind: "quota",
          errorMessage: "Campaign provider call budget exhausted",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const startMs = Date.now();
    const outcome = await provider.enrichCompany({ domain });
    const durationMs = Date.now() - startMs;

    await db.insert(providerUsage).values({
      provider: provider.name,
      operation: "organization_enrich",
      campaignId: campaign.id,
      jobId: job.id,
      units: outcome.ok ? (outcome.usage.units ?? 1) : 1,
      requestId: outcome.ok ? (outcome.usage.requestId ?? null) : null,
      outcome: outcome.ok ? "ok" : outcome.kind,
      durationMs,
    });

    if (!outcome.ok) {
      const canRetry =
        RETRYABLE_ERRORS.has(outcome.kind) && job.attempts < job.max_attempts;
      await db
        .update(discoveryJobs)
        .set({
          status: canRetry ? "retrying" : "failed",
          nextRunAt: canRetry
            ? new Date(Date.now() + computeBackoffMs(job.attempts, outcome.retryAfterMs))
            : null,
          errorKind: outcome.kind,
          errorMessage: outcome.message ?? outcome.kind,
          lockedAt: null,
          lockedBy: null,
          finishedAt: canRetry ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const enriched = outcome.data;
    if (enriched) {
      const payloadHash = stablePayloadHash(enriched.rawPayload);
      const hqCity = normalizePlace(enriched.hqCity);
      const hqState = normalizePlace(enriched.hqState);
      const hqCountry = normalizePlace(enriched.hqCountry);
      const industry = normalizeIndustry(enriched.industry);

      await db.transaction(async (tx) => {
        await tx
          .insert(sourceRecords)
          .values({
            provider: enriched.provider,
            recordType: "company",
            externalId: enriched.externalId,
            payloadHash,
            payload: enriched.rawPayload,
            normalized: {
              displayName: enriched.name,
              domain: normalizeDomain(enriched.domain ?? domain),
              industry,
              hqCity,
              hqState,
              hqCountry,
              estimatedEmployees: enriched.estimatedEmployees,
            },
            sourceUrl: enriched.sourceUrl,
            retrievedAt: new Date(),
            campaignId: campaign.id,
            accountId: job.account_id,
          })
          .onConflictDoNothing();

        // Populate HQ fields without overwriting existing non-null values.
        await tx
          .update(accounts)
          .set({
            hqCity: sql`COALESCE(${accounts.hqCity}, ${hqCity})`,
            hqState: sql`COALESCE(${accounts.hqState}, ${hqState})`,
            hqCountry: sql`COALESCE(${accounts.hqCountry}, ${hqCountry})`,
            sourceIndustryCode: sql`COALESCE(${accounts.sourceIndustryCode}, ${enriched.industry})`,
            industry: sql`CASE WHEN ${accounts.industry} = 'unknown' THEN ${industry} ELSE ${accounts.industry} END`,
            updatedAt: new Date(),
          })
          .where(eq(accounts.id, job.account_id!));
      });
    }

    await db
      .update(discoveryJobs)
      .set({
        status: "succeeded",
        lockedAt: null,
        lockedBy: null,
        errorKind: null,
        errorMessage: null,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(discoveryJobs.id, job.id));
  }

  async function handleResearchJob(
    job: ClaimedJobRow,
    campaign: typeof discoveryCampaigns.$inferSelect,
  ): Promise<void> {
    if (!research || !job.account_id) {
      await db
        .update(discoveryJobs)
        .set({
          status: research ? "succeeded" : "failed",
          errorKind: research ? null : "invalid_state",
          errorMessage: research ? null : "Research service is not configured",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const reserved = await reserveProviderCall(campaign.id);
    if (!reserved) {
      await db
        .update(discoveryCampaigns)
        .set({ stopReason: "budget_exhausted", updatedAt: new Date() })
        .where(eq(discoveryCampaigns.id, campaign.id));
      await db
        .update(discoveryJobs)
        .set({
          status: "cancelled",
          errorKind: "quota",
          errorMessage: "Campaign provider call budget exhausted",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const startMs = Date.now();
    const res = await research.researchAccount({
      accountId: job.account_id,
      campaignId: campaign.id,
    });
    const durationMs = Date.now() - startMs;

    await db.insert(providerUsage).values({
      provider: "mock_exa",
      operation: "research_and_extract",
      campaignId: campaign.id,
      jobId: job.id,
      units: 1,
      requestId: null,
      outcome: res.ok ? "ok" : (res.errorKind ?? "upstream"),
      durationMs,
    });

    if (!res.ok) {
      const kind = res.errorKind ?? "upstream";
      const canRetry = RETRYABLE_ERRORS.has(kind) && job.attempts < job.max_attempts;
      await db
        .update(discoveryJobs)
        .set({
          status: canRetry ? "retrying" : "failed",
          nextRunAt: canRetry
            ? new Date(Date.now() + computeBackoffMs(job.attempts, res.retryAfterMs))
            : null,
          errorKind: kind,
          errorMessage: res.errorMessage ?? kind,
          lockedAt: null,
          lockedBy: null,
          finishedAt: canRetry ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    if (
      contacts &&
      job.payload?.domain &&
      (res.status === "qualified" || res.status === "needs_review")
    ) {
      await db
        .insert(discoveryJobs)
        .values({
          campaignId: campaign.id,
          accountId: job.account_id,
          jobType: "find_contacts",
          provider: "mock_apollo_contacts",
          idempotencyKey: `find_contacts:${campaign.id}:${job.account_id}:mock_apollo_contacts:1`,
          payload: { domain: job.payload.domain },
          status: "queued",
        })
        .onConflictDoNothing();
    }

    await db
      .update(discoveryJobs)
      .set({
        status: "succeeded",
        lockedAt: null,
        lockedBy: null,
        errorKind: null,
        errorMessage: null,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(discoveryJobs.id, job.id));
  }

  async function handleFindContactsJob(
    job: ClaimedJobRow,
    campaign: typeof discoveryCampaigns.$inferSelect,
  ): Promise<void> {
    if (!contacts || !job.account_id) {
      await db
        .update(discoveryJobs)
        .set({
          status: contacts ? "succeeded" : "failed",
          errorKind: contacts ? null : "invalid_state",
          errorMessage: contacts ? null : "Contacts service is not configured",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const reserved = await reserveProviderCall(campaign.id);
    if (!reserved) {
      await db
        .update(discoveryCampaigns)
        .set({ stopReason: "budget_exhausted", updatedAt: new Date() })
        .where(eq(discoveryCampaigns.id, campaign.id));
      await db
        .update(discoveryJobs)
        .set({
          status: "cancelled",
          errorKind: "quota",
          errorMessage: "Campaign provider call budget exhausted",
          lockedAt: null,
          lockedBy: null,
          finishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    const startMs = Date.now();
    const res = await contacts.discoverAndVerifyForAccount({
      accountId: job.account_id,
      campaignId: campaign.id,
      maxContactsPerAccount: campaign.maxContactsPerAccount,
    });
    const durationMs = Date.now() - startMs;

    await db.insert(providerUsage).values({
      provider: "mock_apollo_contacts",
      operation: "find_and_verify_contacts",
      campaignId: campaign.id,
      jobId: job.id,
      units: res.skipped ? 0 : 1,
      requestId: null,
      outcome: res.ok ? (res.skipped ? "skipped" : "ok") : (res.errorKind ?? "upstream"),
      durationMs,
    });

    if (!res.ok) {
      const kind = res.errorKind ?? "upstream";
      const canRetry = RETRYABLE_ERRORS.has(kind) && job.attempts < job.max_attempts;
      await db
        .update(discoveryJobs)
        .set({
          status: canRetry ? "retrying" : "failed",
          nextRunAt: canRetry
            ? new Date(Date.now() + computeBackoffMs(job.attempts, res.retryAfterMs))
            : null,
          errorKind: kind,
          errorMessage: res.errorMessage ?? kind,
          lockedAt: null,
          lockedBy: null,
          finishedAt: canRetry ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(discoveryJobs.id, job.id));
      return;
    }

    await db
      .update(discoveryJobs)
      .set({
        status: "succeeded",
        lockedAt: null,
        lockedBy: null,
        errorKind: null,
        errorMessage: null,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(discoveryJobs.id, job.id));
  }

  return {
    async listCampaigns(): Promise<CampaignSummary[]> {
      const rows = await db
        .select({ id: discoveryCampaigns.id })
        .from(discoveryCampaigns)
        .orderBy(desc(discoveryCampaigns.createdAt))
        .limit(100);

      return Promise.all(rows.map((row) => getCampaignSummary(row.id)));
    },

    async createCampaign(
      input: CreateCampaignInput,
      userId: string,
    ): Promise<CampaignSummary> {
      const inserted = await db
        .insert(discoveryCampaigns)
        .values({
          name: input.name,
          country: input.country.toUpperCase(),
          industry: input.industry,
          subIndustries: input.subIndustries,
          states: input.states,
          cities: input.cities,
          keywords: input.keywords,
          employeeMin: input.employeeMin ?? null,
          employeeMax: input.employeeMax ?? null,
          contactTitles: input.contactTitles,
          enrichContacts: input.enrichContacts,
          sources: input.sources,
          maxCompanies: input.maxCompanies,
          maxContactsPerAccount: input.maxContactsPerAccount,
          maxProviderCalls: input.maxProviderCalls,
          status: "draft",
          createdBy: userId,
        })
        .returning({ id: discoveryCampaigns.id });

      const id = inserted[0]!.id;
      await audit.record({
        actorType: "user",
        actorId: userId,
        action: "campaign.created",
        entityType: "discovery_campaign",
        entityId: id,
        changes: { name: input.name, industry: input.industry },
      });

      return getCampaignSummary(id);
    },

    async getCampaign(campaignId: string): Promise<CampaignSummary> {
      return getCampaignSummary(campaignId);
    },

    async startCampaign(
      campaignId: string,
      userId: string,
      idempotencyKey: string,
    ): Promise<CampaignSummary> {
      const rows = await db
        .select()
        .from(discoveryCampaigns)
        .where(eq(discoveryCampaigns.id, campaignId))
        .limit(1);
      const campaign = rows[0];
      if (!campaign) {
        throw new CampaignError("NOT_FOUND", "Campaign not found");
      }

      if (campaign.status === "cancelled") {
        throw new CampaignError(
          "INVALID_STATE",
          "Cancelled campaign cannot be started",
        );
      }

      // Idempotent start: only transition draft -> queued and seed page 1 job once.
      if (campaign.status === "draft") {
        await db.transaction(async (tx) => {
          await tx
            .update(discoveryCampaigns)
            .set({
              status: "queued",
              startedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(discoveryCampaigns.id, campaignId),
                eq(discoveryCampaigns.status, "draft"),
              ),
            );

          await tx
            .insert(discoveryJobs)
            .values({
              campaignId,
              jobType: "discover_companies",
              provider: provider.name,
              idempotencyKey: `discover_companies:${campaignId}:all:${provider.name}:1`,
              payload: { cursor: "1" },
              status: "queued",
            })
            .onConflictDoNothing();
        });

        await audit.record({
          actorType: "user",
          actorId: userId,
          action: "campaign.started",
          entityType: "discovery_campaign",
          entityId: campaignId,
          changes: { idempotencyKey },
        });
      }

      return getCampaignSummary(campaignId);
    },

    async cancelCampaign(
      campaignId: string,
      userId: string,
    ): Promise<CampaignSummary> {
      const rows = await db
        .select()
        .from(discoveryCampaigns)
        .where(eq(discoveryCampaigns.id, campaignId))
        .limit(1);
      if (!rows[0]) {
        throw new CampaignError("NOT_FOUND", "Campaign not found");
      }

      await db.transaction(async (tx) => {
        await tx
          .update(discoveryCampaigns)
          .set({
            status: "cancelled",
            stopReason: "cancelled_by_user",
            finishedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(discoveryCampaigns.id, campaignId));

        await tx
          .update(discoveryJobs)
          .set({
            status: "cancelled",
            finishedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(discoveryJobs.campaignId, campaignId),
              inArray(discoveryJobs.status, ["pending", "queued", "retrying"]),
            ),
          );
      });

      await audit.record({
        actorType: "user",
        actorId: userId,
        action: "campaign.cancelled",
        entityType: "discovery_campaign",
        entityId: campaignId,
      });

      return getCampaignSummary(campaignId);
    },

    async processCampaignBatch(
      campaignId: string,
      batchSize = 5,
    ): Promise<{
      campaign: CampaignSummary;
      processed: number;
      remaining: number;
    }> {
      const rows = await db
        .select()
        .from(discoveryCampaigns)
        .where(eq(discoveryCampaigns.id, campaignId))
        .limit(1);
      const campaign = rows[0];
      if (!campaign) {
        throw new CampaignError("NOT_FOUND", "Campaign not found");
      }

      if (campaign.status === "cancelled" || campaign.status === "draft") {
        const summary = await getCampaignSummary(campaignId);
        return { campaign: summary, processed: 0, remaining: 0 };
      }

      const workerId = `batch-${crypto.randomUUID().slice(0, 8)}`;
      const staleBefore = new Date(Date.now() - STALE_LOCK_MS);

      // Claim jobs safely using FOR UPDATE SKIP LOCKED so concurrent calls never double-process.
      const claimed = await db.transaction(async (tx) => {
        const claimResult = await tx.execute(sql`
          WITH next_jobs AS (
            SELECT id
            FROM discovery_jobs
            WHERE campaign_id = ${campaignId}
              AND (
                (status IN ('pending', 'queued', 'retrying') AND (next_run_at IS NULL OR next_run_at <= now()))
                OR (status = 'running' AND locked_at < ${staleBefore.toISOString()}::timestamptz)
              )
            ORDER BY created_at ASC
            LIMIT ${Math.min(Math.max(batchSize, 1), 10)}
            FOR UPDATE SKIP LOCKED
          )
          UPDATE discovery_jobs j
          SET
            status = 'running',
            attempts = j.attempts + 1,
            locked_at = now(),
            locked_by = ${workerId},
            started_at = COALESCE(j.started_at, now()),
            updated_at = now()
          FROM next_jobs
          WHERE j.id = next_jobs.id
          RETURNING
            j.id,
            j.campaign_id,
            j.account_id,
            j.job_type,
            j.provider,
            j.idempotency_key,
            j.payload,
            j.attempts,
            j.max_attempts
        `);

        const claimedRows = claimResult.rows as unknown as ClaimedJobRow[];
        if (claimedRows.length > 0 && campaign.status === "queued") {
          await tx
            .update(discoveryCampaigns)
            .set({ status: "running", updatedAt: new Date() })
            .where(eq(discoveryCampaigns.id, campaignId));
        }

        return claimedRows;
      });

      for (const job of claimed) {
        if (job.job_type === "discover_companies") {
          await handleDiscoverJob(job, campaign);
        } else if (job.job_type === "enrich_company") {
          await handleEnrichJob(job, campaign);
        } else if (job.job_type === "research_company") {
          await handleResearchJob(job, campaign);
        } else if (job.job_type === "find_contacts") {
          await handleFindContactsJob(job, campaign);
        } else {
          await db
            .update(discoveryJobs)
            .set({
              status: "failed",
              errorKind: "invalid_state",
              errorMessage: `Unsupported job type: ${job.job_type}`,
              lockedAt: null,
              lockedBy: null,
              finishedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(discoveryJobs.id, job.id));
        }
      }

      await finalizeCampaignIfDone(campaignId);
      const summary = await getCampaignSummary(campaignId);
      const remaining =
        summary.jobs.pending +
        summary.jobs.queued +
        summary.jobs.running +
        summary.jobs.retrying;

      return {
        campaign: summary,
        processed: claimed.length,
        remaining,
      };
    },

    async queueContactsForCampaign(
      campaignId: string,
      userId: string,
    ): Promise<CampaignSummary> {
      if (!contacts) {
        throw new CampaignError(
          "INVALID_STATE",
          "Contacts service is not configured",
        );
      }

      const [campaign] = await db
        .select()
        .from(discoveryCampaigns)
        .where(eq(discoveryCampaigns.id, campaignId))
        .limit(1);
      if (!campaign) {
        throw new CampaignError("NOT_FOUND", "Campaign not found");
      }

      // Only enqueue contact discovery for qualified or needs_review companies with a domain.
      const eligible = await db
        .select({
          accountId: accounts.id,
          domain: accounts.domain,
          status: leads.qualificationStatus,
          overrideStatus: leads.overrideStatus,
        })
        .from(campaignAccounts)
        .innerJoin(accounts, eq(campaignAccounts.accountId, accounts.id))
        .innerJoin(leads, eq(leads.accountId, accounts.id))
        .where(eq(campaignAccounts.campaignId, campaignId));

      const filtered = eligible.filter((row) => {
        const eff = row.overrideStatus ?? row.status;
        return Boolean(row.domain) && (eff === "qualified" || eff === "needs_review");
      });

      if (filtered.length > 0) {
        const jobsToQueue = filtered.map((row) => ({
          campaignId,
          accountId: row.accountId,
          jobType: "find_contacts",
          provider: "mock_apollo_contacts",
          idempotencyKey: `find_contacts:${campaignId}:${row.accountId}:mock_apollo_contacts:1`,
          payload: { domain: row.domain },
          status: "queued" as const,
        }));

        await db.transaction(async (tx) => {
          const inserted = await tx
            .insert(discoveryJobs)
            .values(jobsToQueue)
            .onConflictDoNothing()
            .returning({ id: discoveryJobs.id });

          if (inserted.length > 0) {
            await tx
              .update(discoveryCampaigns)
              .set({
                status: "queued",
                finishedAt: null,
                updatedAt: new Date(),
              })
              .where(eq(discoveryCampaigns.id, campaignId));
          }
        });

        await audit.record({
          actorType: "user",
          actorId: userId,
          action: "campaign.contacts_queued",
          entityType: "discovery_campaign",
          entityId: campaignId,
          changes: { eligibleAccounts: filtered.length },
        });
      }

      return getCampaignSummary(campaignId);
    },

    async queueResearchForCampaign(
      campaignId: string,
      userId: string,
    ): Promise<CampaignSummary> {
      if (!research) {
        throw new CampaignError(
          "INVALID_STATE",
          "Research service is not configured",
        );
      }

      const [campaign] = await db
        .select()
        .from(discoveryCampaigns)
        .where(eq(discoveryCampaigns.id, campaignId))
        .limit(1);
      if (!campaign) {
        throw new CampaignError("NOT_FOUND", "Campaign not found");
      }

      const linked = await db
        .select({
          accountId: accounts.id,
          domain: accounts.domain,
        })
        .from(campaignAccounts)
        .innerJoin(accounts, eq(campaignAccounts.accountId, accounts.id))
        .where(eq(campaignAccounts.campaignId, campaignId));

      if (linked.length > 0) {
        const jobsToQueue = linked.map((row) => ({
          campaignId,
          accountId: row.accountId,
          jobType: "research_company",
          provider: "mock_exa",
          idempotencyKey: `research_company:${campaignId}:${row.accountId}:mock_exa:1`,
          payload: { domain: row.domain },
          status: "queued" as const,
        }));

        await db.transaction(async (tx) => {
          const inserted = await tx
            .insert(discoveryJobs)
            .values(jobsToQueue)
            .onConflictDoNothing()
            .returning({ id: discoveryJobs.id });

          if (inserted.length > 0) {
            await tx
              .update(discoveryCampaigns)
              .set({
                status: "queued",
                finishedAt: null,
                updatedAt: new Date(),
              })
              .where(eq(discoveryCampaigns.id, campaignId));
          }
        });

        await audit.record({
          actorType: "user",
          actorId: userId,
          action: "campaign.research_queued",
          entityType: "discovery_campaign",
          entityId: campaignId,
          changes: { accountsCount: linked.length },
        });
      }

      return getCampaignSummary(campaignId);
    },

    async listCampaignJobs(campaignId: string) {
      await getCampaignSummary(campaignId);
      return db
        .select({
          id: discoveryJobs.id,
          jobType: discoveryJobs.jobType,
          provider: discoveryJobs.provider,
          status: discoveryJobs.status,
          attempts: discoveryJobs.attempts,
          maxAttempts: discoveryJobs.maxAttempts,
          errorKind: discoveryJobs.errorKind,
          errorMessage: discoveryJobs.errorMessage,
          startedAt: discoveryJobs.startedAt,
          finishedAt: discoveryJobs.finishedAt,
          createdAt: discoveryJobs.createdAt,
        })
        .from(discoveryJobs)
        .where(eq(discoveryJobs.campaignId, campaignId))
        .orderBy(desc(discoveryJobs.createdAt))
        .limit(200);
    },

    async listCampaignAccounts(campaignId: string) {
      await getCampaignSummary(campaignId);
      const rows = await db
        .select({
          accountId: accounts.id,
          displayName: accounts.displayName,
          normalizedName: accounts.normalizedName,
          domain: accounts.domain,
          industry: accounts.industry,
          hqCity: accounts.hqCity,
          hqState: accounts.hqState,
          hqCountry: accounts.hqCountry,
          matchState: campaignAccounts.matchState,
          provider: sourceRecords.provider,
          retrievedAt: sourceRecords.retrievedAt,
        })
        .from(campaignAccounts)
        .innerJoin(accounts, eq(campaignAccounts.accountId, accounts.id))
        .leftJoin(
          sourceRecords,
          eq(campaignAccounts.sourceRecordId, sourceRecords.id),
        )
        .where(eq(campaignAccounts.campaignId, campaignId))
        .orderBy(accounts.displayName)
        .limit(200);

      return rows.map((row) => ({
        accountId: row.accountId,
        displayName: row.displayName,
        normalizedName: row.normalizedName,
        domain: row.domain,
        industry: row.industry,
        hqCity: row.hqCity,
        hqState: row.hqState,
        hqCountry: row.hqCountry,
        matchState: row.matchState,
        provider: row.provider ?? provider.name,
        retrievedAt: row.retrievedAt?.toISOString() ?? null,
      }));
    },
  };
}
