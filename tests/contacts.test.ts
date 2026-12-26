import { describe, expect, it } from "vitest";
import {
  arePersonNamesCompatible,
  classifyContactRelevance,
  isRoleMailbox,
} from "@/server/modules/contacts/relevance";
import { MockApolloContactsProvider } from "@/server/modules/providers/mock-contacts";
import {
  emailToHunterFixtureKey,
  MockHunterProvider,
} from "@/server/modules/providers/mock-hunter";

describe("contact relevance and safety helpers", () => {
  it("classifies titles per FLOWS.md §5", () => {
    expect(classifyContactRelevance("Maintenance Head", "current")).toBe("high");
    expect(classifyContactRelevance("Plant Manager", "current")).toBe("high");
    expect(classifyContactRelevance("Reliability Engineer Lead", "current")).toBe("high");
    expect(classifyContactRelevance("Operations Director", "current")).toBe("medium");
    expect(classifyContactRelevance("Managing Director", "current")).toBe("medium");
    expect(classifyContactRelevance("Procurement Manager", "current")).toBe("contextual");
    expect(classifyContactRelevance("Maintenance Head", "former")).toBe("unknown");
    expect(classifyContactRelevance(null, "current")).toBe("unknown");
  });

  it("detects role mailboxes and checks name compatibility", () => {
    expect(isRoleMailbox("info@aravali.example")).toBe(true);
    expect(isRoleMailbox("SALES@aravali.example")).toBe(true);
    expect(isRoleMailbox("neha.placeholder0@aravali.example")).toBe(false);
    expect(arePersonNamesCompatible("Neha Placeholder", "neha placeholder")).toBe(true);
    expect(arePersonNamesCompatible("Neha Placeholder", "Vikram Placeholder")).toBe(false);
  });
});

describe("mock contacts and email verifier adapters", () => {
  const apollo = new MockApolloContactsProvider();
  const hunter = new MockHunterProvider();

  it("searches and enriches contacts without trusting Apollo email_status", async () => {
    const hits = await apollo.searchContacts("aravaliispat-st.example", 5);
    expect(hits.ok).toBe(true);
    if (!hits.ok) return;
    expect(hits.data.length).toBeGreaterThan(0);

    const person = await apollo.enrichContact(hits.data[0]!.externalId);
    expect(person.ok).toBe(true);
    if (!person.ok || !person.data) return;
    expect(person.data.email).toBeTruthy();
    expect("emailStatus" in person.data).toBe(false);
  });

  it("maps emails to _at_ keys and preserves non-valid Hunter statuses honestly", async () => {
    expect(emailToHunterFixtureKey("neha.placeholder0@aravaliispat-st.example")).toBe(
      "neha.placeholder0_at_aravaliispat-st.example",
    );

    const validRes = await hunter.verifyEmail(
      "neha.placeholder0@aravaliispat-st.example",
    );
    expect(validRes.ok).toBe(true);
    if (!validRes.ok) return;
    expect(validRes.data.status).toBe("valid");

    const missingRes = await hunter.verifyEmail("nobody@missing.example");
    expect(missingRes.ok).toBe(true);
    if (!missingRes.ok) return;
    expect(missingRes.data.status).toBe("unknown");

    const traversal = await hunter.verifyEmail("../secret@x.example");
    expect(traversal.ok).toBe(true);
    if (!traversal.ok) return;
    expect(traversal.data.status).toBe("unknown");
  });
});
