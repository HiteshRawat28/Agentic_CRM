import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb, getPool } from "./index";
import {
  catalogueProducts,
  pipelineStages,
  policySettings,
  ruleSets,
  users,
  voiceAgentSettings,
} from "./schema";
import { envSchema } from "../lib/env";
import {
  DEFAULT_ASHA_SYSTEM_PROMPT,
  VOICE_SETTINGS_DEFAULT_KEY,
} from "../server/modules/calls/config";
import { DEFAULT_PIPELINE_STAGES } from "../server/modules/core/service";
import { POLICY_DEFAULT_KEY } from "../server/modules/policy/service";
import { SAMPLE_CATALOGUE_PRODUCTS } from "../server/modules/quotes/pricing";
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

  // Seed default shared policy_settings (Autonomous mode, Mon–Sat 09:00–18:00 IST) idempotently.
  const existingPolicy = await db
    .select({ id: policySettings.id })
    .from(policySettings)
    .where(eq(policySettings.key, POLICY_DEFAULT_KEY))
    .limit(1);

  if (existingPolicy.length === 0) {
    await db.insert(policySettings).values({
      key: POLICY_DEFAULT_KEY,
      mode: "autonomous",
      businessHoursStart: "09:00",
      businessHoursEnd: "18:00",
      businessDays: [1, 2, 3, 4, 5, 6],
      timezone: "Asia/Kolkata",
      requireApprovalForExternal: false,
    });
    console.log("Seeded default policy_settings (autonomous, IST).");
  } else {
    console.log("policy_settings default row already exists.");
  }

  // Seed sample pipeline_stages idempotently.
  let insertedStages = 0;
  for (const stage of DEFAULT_PIPELINE_STAGES) {
    const res = await db
      .insert(pipelineStages)
      .values(stage)
      .onConflictDoNothing({ target: pipelineStages.key })
      .returning({ id: pipelineStages.id });
    insertedStages += res.length;
  }
  console.log(
    insertedStages > 0
      ? `Seeded ${insertedStages} sample pipeline_stages.`
      : "pipeline_stages already seeded.",
  );

  // Seed sample catalogue_products idempotently.
  let insertedProducts = 0;
  for (const prod of SAMPLE_CATALOGUE_PRODUCTS) {
    const res = await db
      .insert(catalogueProducts)
      .values(prod)
      .onConflictDoNothing({ target: catalogueProducts.sku })
      .returning({ id: catalogueProducts.id });
    insertedProducts += res.length;
  }
  console.log(
    insertedProducts > 0
      ? `Seeded ${insertedProducts} sample catalogue_products.`
      : "catalogue_products already seeded.",
  );
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end().catch(() => {});
  });
