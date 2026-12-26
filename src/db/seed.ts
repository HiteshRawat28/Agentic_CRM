import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb, getPool } from "./index";
import { users } from "./schema";
import { envSchema } from "../lib/env";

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
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end().catch(() => {});
  });
