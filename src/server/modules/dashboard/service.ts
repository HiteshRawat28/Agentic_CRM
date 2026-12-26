import { sql } from "drizzle-orm";
import type { Database } from "@/db";

export interface LeadIntelligenceCounts {
  totals: {
    campaigns: number;
    accounts: number;
    facilities: number;
    leads: number;
    contacts: number;
    imports: number;
    providerCalls: number;
  };
  leadsByFitStatus: {
    qualified: number;
    needs_review: number;
    incomplete: number;
    not_fit: number;
  };
  leadsByPriority: {
    A: number;
    B: number;
    C: number;
    D: number;
  };
  contactsByEmailStatus: {
    valid: number;
    accept_all: number;
    unknown: number;
    invalid: number;
    webmail: number;
    disposable: number;
    unverified: number;
  };
  plantsByBand: {
    high: number;
    medium: number;
    low: number;
    insufficient_data: number;
  };
  accountsByIndustry: {
    steel: number;
    automobile: number;
    textile: number;
    other: number;
    unknown: number;
  };
  reviewQueue: {
    conflictingEvidence: number;
    leadsNeedsReview: number;
    openDuplicates: number;
    totalOpen: number;
  };
  jobs: {
    pending: number;
    queued: number;
    running: number;
    retrying: number;
    succeeded: number;
    failed: number;
    cancelled: number;
  };
}

function toCountMap(rows: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows as Array<{ key: string | null; count: number }>) {
    if (r.key) map.set(r.key, Number(r.count));
  }
  return map;
}

export function createDashboardService(deps: { db: Database }) {
  const { db } = deps;

  return {
    async getCounts(): Promise<LeadIntelligenceCounts> {
      const [
        totalsRes,
        fitRes,
        priorityRes,
        emailRes,
        bandRes,
        industryRes,
        reviewRes,
        jobsRes,
      ] = await Promise.all([
        db.execute(sql`
          SELECT
            (SELECT count(*)::int FROM discovery_campaigns) AS campaigns,
            (SELECT count(*)::int FROM accounts WHERE merged_into_id IS NULL) AS accounts,
            (SELECT count(*)::int FROM facilities) AS facilities,
            (SELECT count(*)::int FROM leads) AS leads,
            (SELECT count(*)::int FROM contacts WHERE merged_into_id IS NULL) AS contacts,
            (SELECT count(*)::int FROM imports) AS imports,
            (SELECT count(*)::int FROM provider_usage) AS provider_calls
        `),
        db.execute(sql`
          SELECT COALESCE(override_status, qualification_status) AS key, count(*)::int AS count
          FROM leads
          GROUP BY 1
        `),
        db.execute(sql`
          SELECT priority AS key, count(*)::int AS count
          FROM leads
          GROUP BY 1
        `),
        db.execute(sql`
          SELECT email_status AS key, count(*)::int AS count
          FROM contacts
          WHERE merged_into_id IS NULL
          GROUP BY 1
        `),
        db.execute(sql`
          SELECT status AS key, count(*)::int AS count
          FROM (
            SELECT DISTINCT ON (la.facility_id) la.status
            FROM lead_assessments la
            INNER JOIN leads l ON l.id = la.lead_id
            WHERE la.dimension = 'pdm_suitability'
              AND la.facility_id IS NOT NULL
              AND l.qualification_status IN ('qualified', 'needs_review')
            ORDER BY la.facility_id, la.assessed_at DESC
          ) latest
          GROUP BY 1
        `),
        db.execute(sql`
          SELECT industry AS key, count(*)::int AS count
          FROM accounts
          WHERE merged_into_id IS NULL
          GROUP BY 1
        `),
        db.execute(sql`
          SELECT
            (SELECT count(*)::int FROM evidence WHERE review_status = 'conflicting') AS conflicting_evidence,
            (SELECT count(*)::int FROM leads WHERE qualification_status = 'needs_review') AS leads_needs_review,
            (SELECT count(*)::int FROM possible_duplicates WHERE status = 'open') AS open_duplicates
        `),
        db.execute(sql`
          SELECT status AS key, count(*)::int AS count
          FROM discovery_jobs
          GROUP BY 1
        `),
      ]);

      const t = (totalsRes.rows[0] ?? {}) as Record<string, number>;
      const rv = (reviewRes.rows[0] ?? {}) as Record<string, number>;
      const fitMap = toCountMap(fitRes.rows);
      const prioMap = toCountMap(priorityRes.rows);
      const emailMap = toCountMap(emailRes.rows);
      const bandMap = toCountMap(bandRes.rows);
      const indMap = toCountMap(industryRes.rows);
      const jobMap = toCountMap(jobsRes.rows);

      const conflictingEvidence = Number(rv.conflicting_evidence ?? 0);
      const leadsNeedsReview = Number(rv.leads_needs_review ?? 0);
      const openDuplicates = Number(rv.open_duplicates ?? 0);

      return {
        totals: {
          campaigns: Number(t.campaigns ?? 0),
          accounts: Number(t.accounts ?? 0),
          facilities: Number(t.facilities ?? 0),
          leads: Number(t.leads ?? 0),
          contacts: Number(t.contacts ?? 0),
          imports: Number(t.imports ?? 0),
          providerCalls: Number(t.provider_calls ?? 0),
        },
        leadsByFitStatus: {
          qualified: fitMap.get("qualified") ?? 0,
          needs_review: fitMap.get("needs_review") ?? 0,
          incomplete: fitMap.get("incomplete") ?? 0,
          not_fit: fitMap.get("not_fit") ?? 0,
        },
        leadsByPriority: {
          A: prioMap.get("A") ?? 0,
          B: prioMap.get("B") ?? 0,
          C: prioMap.get("C") ?? 0,
          D: prioMap.get("D") ?? 0,
        },
        contactsByEmailStatus: {
          valid: emailMap.get("valid") ?? 0,
          accept_all: emailMap.get("accept_all") ?? 0,
          unknown: emailMap.get("unknown") ?? 0,
          invalid: emailMap.get("invalid") ?? 0,
          webmail: emailMap.get("webmail") ?? 0,
          disposable: emailMap.get("disposable") ?? 0,
          unverified: emailMap.get("unverified") ?? 0,
        },
        plantsByBand: {
          high: bandMap.get("high") ?? 0,
          medium: bandMap.get("medium") ?? 0,
          low: bandMap.get("low") ?? 0,
          insufficient_data: bandMap.get("insufficient_data") ?? 0,
        },
        accountsByIndustry: {
          steel: indMap.get("steel") ?? 0,
          automobile: indMap.get("automobile") ?? 0,
          textile: indMap.get("textile") ?? 0,
          other: indMap.get("other") ?? 0,
          unknown: indMap.get("unknown") ?? 0,
        },
        reviewQueue: {
          conflictingEvidence,
          leadsNeedsReview,
          openDuplicates,
          totalOpen: conflictingEvidence + leadsNeedsReview + openDuplicates,
        },
        jobs: {
          pending: jobMap.get("pending") ?? 0,
          queued: jobMap.get("queued") ?? 0,
          running: jobMap.get("running") ?? 0,
          retrying: jobMap.get("retrying") ?? 0,
          succeeded: jobMap.get("succeeded") ?? 0,
          failed: jobMap.get("failed") ?? 0,
          cancelled: jobMap.get("cancelled") ?? 0,
        },
      };
    },
  };
}
