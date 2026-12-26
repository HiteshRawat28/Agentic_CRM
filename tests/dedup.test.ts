import { describe, expect, it } from "vitest";
import {
  buildAdvisoryLockKeys,
  decideAccountMatch,
  normalizeCin,
  normalizeCompanyName,
  normalizeDomain,
  trigramSimilarity,
} from "@/server/modules/dedup/normalize";

describe("normalization", () => {
  it("normalizes company names and strips legal suffixes", () => {
    expect(normalizeCompanyName("DOAB ROLLING MILLS PRIVATE LIMITED")).toBe(
      "doab rolling mills",
    );
    expect(normalizeCompanyName("Aravali Ispat Pvt. Ltd.")).toBe(
      "aravali ispat",
    );
    expect(normalizeCompanyName("Apex Tools & Castings LLP")).toBe(
      "apex tools and castings",
    );
  });

  it("normalizes domains and ignores free mail and directories", () => {
    expect(
      normalizeDomain("https://www.doabrollingmills-st.example/about"),
    ).toBe("doabrollingmills-st.example");
    expect(normalizeDomain("aravaliispat-st.example")).toBe(
      "aravaliispat-st.example",
    );
    expect(normalizeDomain("https://gmail.com")).toBeNull();
    expect(normalizeDomain("https://www.indiamart.com/company")).toBeNull();
    expect(normalizeDomain(null)).toBeNull();
  });

  it("validates 21-character Indian CIN", () => {
    expect(normalizeCin("u27100mh2010plc123456")).toBe(
      "U27100MH2010PLC123456",
    );
    expect(normalizeCin("INVALID-CIN")).toBeNull();
  });

  it("returns sorted deduplicated advisory lock keys", () => {
    expect(
      buildAdvisoryLockKeys({
        normalizedName: "aravali ispat",
        domain: "aravaliispat-st.example",
        cin: "U27100MH2010PLC123456",
      }),
    ).toEqual([
      "cin:U27100MH2010PLC123456",
      "domain:aravaliispat-st.example",
      "name:aravali ispat",
    ]);
  });
});

describe("FLOWS §4 account matching", () => {
  it("auto-links on exact CIN", () => {
    const decision = decideAccountMatch(
      {
        normalizedName: "different legal name",
        domain: null,
        cin: "U27100MH2010PLC123456",
        hqState: null,
        hqCity: null,
      },
      [
        {
          id: "acc-1",
          normalizedName: "aravali ispat",
          domain: "aravali.example",
          cin: "U27100MH2010PLC123456",
          hqState: "Rajasthan",
          hqCity: "Bhilwara",
        },
      ],
    );
    expect(decision).toEqual({
      kind: "auto_link",
      targetId: "acc-1",
      reason: "same_cin",
    });
  });

  it("never auto-links when CINs differ, sends to review if similar", () => {
    const decision = decideAccountMatch(
      {
        normalizedName: "aravali ispat",
        domain: "aravali.example",
        cin: "U27100MH2011PLC999999",
        hqState: "Rajasthan",
        hqCity: "Bhilwara",
      },
      [
        {
          id: "acc-1",
          normalizedName: "aravali ispat",
          domain: "aravali.example",
          cin: "U27100MH2010PLC123456",
          hqState: "Rajasthan",
          hqCity: "Bhilwara",
        },
      ],
    );
    expect(decision.kind).toBe("review");
    if (decision.kind === "review") {
      expect(decision.reason).toBe("conflicting_cin");
    }
  });

  it("auto-links on same domain and similar name", () => {
    const decision = decideAccountMatch(
      {
        normalizedName: "doab rolling mills",
        domain: "doabrollingmills-st.example",
        cin: null,
        hqState: "Rajasthan",
        hqCity: "Bhilwara",
      },
      [
        {
          id: "acc-2",
          normalizedName: "doab rolling mills",
          domain: "doabrollingmills-st.example",
          cin: null,
          hqState: null,
          hqCity: null,
        },
      ],
    );
    expect(decision).toEqual({
      kind: "auto_link",
      targetId: "acc-2",
      reason: "same_domain_similar_name",
    });
  });

  it("flags same domain with different name as possible duplicate", () => {
    const decision = decideAccountMatch(
      {
        normalizedName: "tapti ispat logistics",
        domain: "taptiispat-st.example",
        cin: null,
        hqState: "Gujarat",
        hqCity: "Ahmedabad",
      },
      [
        {
          id: "acc-3",
          normalizedName: "tapti ispat",
          domain: "taptiispat-st.example",
          cin: null,
          hqState: "Gujarat",
          hqCity: "Ahmedabad",
        },
      ],
    );
    expect(decision.kind).toBe("review");
    if (decision.kind === "review") {
      expect(decision.reason).toBe("same_domain_different_name");
    }
  });

  it("flags similar name without domain as possible duplicate when city does not differ", () => {
    expect(
      trigramSimilarity("coromaandel castings", "coromandel castings"),
    ).toBeGreaterThanOrEqual(0.55);

    const decision = decideAccountMatch(
      {
        normalizedName: "coromaandel castings",
        domain: null,
        cin: null,
        hqState: "Chhattisgarh",
        hqCity: "Raipur",
      },
      [
        {
          id: "acc-4",
          normalizedName: "coromandel castings",
          domain: "coromandelcastings-st.example",
          cin: null,
          hqState: "Chhattisgarh",
          hqCity: "Raipur",
        },
      ],
    );
    expect(decision.kind).toBe("review");
    if (decision.kind === "review") {
      expect(decision.reason).toBe("similar_name_missing_domain");
    }
  });

  it("does not merge similar names when cities differ", () => {
    const decision = decideAccountMatch(
      {
        normalizedName: "coromaandel castings",
        domain: null,
        cin: null,
        hqState: "Maharashtra",
        hqCity: "Pune",
      },
      [
        {
          id: "acc-4",
          normalizedName: "coromandel castings",
          domain: "coromandelcastings-st.example",
          cin: null,
          hqState: "Chhattisgarh",
          hqCity: "Raipur",
        },
      ],
    );
    expect(decision).toEqual({ kind: "new" });
  });
});
