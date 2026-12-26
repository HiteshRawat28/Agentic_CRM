import { describe, expect, it } from "vitest";
import { MockApolloProvider } from "@/server/modules/providers/mock-apollo";

describe("MockApolloProvider", () => {
  const provider = new MockApolloProvider();

  it("reads both pages for all three industries (30 each, 90 total)", async () => {
    let total = 0;

    for (const industry of ["steel", "automobile", "textile"] as const) {
      const p1 = await provider.searchCompanies({ industry }, "1");
      expect(p1.ok).toBe(true);
      if (!p1.ok) continue;
      expect(p1.data.items).toHaveLength(25);
      expect(p1.data.nextCursor).toBe("2");

      const p2 = await provider.searchCompanies({ industry }, "2");
      expect(p2.ok).toBe(true);
      if (!p2.ok) continue;
      expect(p2.data.items).toHaveLength(5);
      expect(p2.data.nextCursor).toBeNull();

      total += p1.data.items.length + p2.data.items.length;
    }

    expect(total).toBe(90);
  });

  it("returns empty page when fixture file is missing", async () => {
    const res = await provider.searchCompanies({ industry: "steel" }, "99");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.items).toEqual([]);
    expect(res.data.nextCursor).toBeNull();
  });

  it("enriches a known domain and skips missing domains cleanly", async () => {
    const enriched = await provider.enrichCompany({
      domain: "aravaliispat-st.example",
    });
    expect(enriched.ok).toBe(true);
    if (!enriched.ok) return;
    expect(enriched.data?.hqCity).toBe("Bhilwara");
    expect(enriched.data?.hqState).toBe("Rajasthan");
    expect(enriched.data?.hqCountry).toBe("India");

    const skipped = await provider.enrichCompany({ domain: null });
    expect(skipped.ok).toBe(true);
    if (!skipped.ok) return;
    expect(skipped.data).toBeNull();

    const traversal = await provider.enrichCompany({ domain: "../secret" });
    expect(traversal.ok).toBe(true);
    if (!traversal.ok) return;
    expect(traversal.data).toBeNull();
  });
});
