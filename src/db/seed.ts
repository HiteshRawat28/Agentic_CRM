import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb, getPool } from "./index";
import { ruleSets, users, voiceAgentSettings } from "./schema";
import { envSchema } from "../lib/env";
import {
  DEFAULT_ASHA_SYSTEM_PROMPT,
  VOICE_SETTINGS_DEFAULT_KEY,
} from "../server/modules/calls/config";
import { DEFAULT_RULE_SET_V0 } from "../server/modules/qualification/rules";

const DEMO_PASSWORD_SENTINEL = "!env-auth";

async function seed() {
  const parsed = envSchema
    .pick({ DATABASE_URL: true, DEMO_LOGIN_EMAIL: true })
    .safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      `Cannot seed demo user: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`,
    );
  }

  const db = getDb();
  const demoEmail = parsed.data.DEMO_LOGIN_EMAIL;

  const existing = await db
    .select({ id: users.id, role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.email, demoEmail))
    .limit(1);

  if (existing.length > 0) {
    const row = existing[0]!;
    if (!row.isActive || row.role !== "admin") {
      await db
        .update(users)
        .set({
          role: "admin",
          isActive: true,
          passwordHash: DEMO_PASSWORD_SENTINEL,
          updatedAt: new Date(),
        })
        .where(eq(users.id, row.id));
      console.log(`Updated demo admin user (${demoEmail}).`);
    } else {
      console.log(`Demo admin user already exists (${demoEmail}).`);
    }
  } else {
    await db.insert(users).values({
      email: demoEmail,
      name: "Demo Admin",
      passwordHash: DEMO_PASSWORD_SENTINEL,
      role: "admin",
      isActive: true,
    });
    console.log(`Seeded demo admin user (${demoEmail}).`);
  }

  // Seed rule_sets v0 idempotently.
  const existingRuleSet = await db
    .select({ id: ruleSets.id })
    .from(ruleSets)
    .where(eq(ruleSets.version, DEFAULT_RULE_SET_V0.version))
    .limit(1);

  if (existingRuleSet.length === 0) {
    await db.insert(ruleSets).values({
      version: DEFAULT_RULE_SET_V0.version,
      config: DEFAULT_RULE_SET_V0 as unknown as Record<string, unknown>,
      isActive: true,
    });
    console.log(`Seeded active rule_set ${DEFAULT_RULE_SET_V0.version}.`);
  } else {
    console.log(`rule_set ${DEFAULT_RULE_SET_V0.version} already exists.`);
  }

  // Seed default shared Asha voice agent system prompt idempotently.
  const existingVoiceSettings = await db
    .select({ id: voiceAgentSettings.id })
    .from(voiceAgentSettings)
    .where(eq(voiceAgentSettings.key, VOICE_SETTINGS_DEFAULT_KEY))
    .limit(1);

  if (existingVoiceSettings.length === 0) {
    await db.insert(voiceAgentSettings).values({
      key: VOICE_SETTINGS_DEFAULT_KEY,
      systemPrompt: DEFAULT_ASHA_SYSTEM_PROMPT,
    });
    console.log("Seeded default voice_agent_settings ('Asha' prompt).");
  } else {
    console.log("voice_agent_settings default prompt already exists.");
  }
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end().catch(() => {});
  });
