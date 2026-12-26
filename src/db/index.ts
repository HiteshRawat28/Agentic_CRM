import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as typeof globalThis & {
  __oswarPgPool?: Pool;
};

export function getPool(): Pool {
  if (!globalForDb.__oswarPgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured");
    }
    globalForDb.__oswarPgPool = new Pool({
      connectionString,
      max: process.env.NODE_ENV === "production" ? 5 : 10,
    });
  }
  return globalForDb.__oswarPgPool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export type Database = ReturnType<typeof getDb>;
