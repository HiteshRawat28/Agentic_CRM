import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { hasDatabaseUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasDatabaseUrl()) {
    return NextResponse.json(
      { status: "not_ready", database: "unconfigured" },
      { status: 503 },
    );
  }

  try {
    await getDb().execute(sql`SELECT 1`);
    return NextResponse.json(
      { status: "ready", database: "ok" },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { status: "not_ready", database: "unreachable" },
      { status: 503 },
    );
  }
}
