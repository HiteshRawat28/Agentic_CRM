import { cookies } from "next/headers";
import { getDb } from "@/db";
import { getEnv } from "@/lib/env";
import {
  createAuditRepository,
  createAuditService,
} from "@/server/modules/audit/service";
import { createAuthRepository } from "@/server/modules/auth/repository";
import {
  createAuthService,
  SESSION_DURATION_MS,
  type AuthSession,
} from "@/server/modules/auth/service";

export const SESSION_COOKIE_NAME = "oswar_session";
export const CSRF_HEADER_NAME = "x-csrf-token";

export function getAuthService() {
  const env = getEnv();
  const db = getDb();
  return createAuthService({
    repo: createAuthRepository(db),
    audit: createAuditService(createAuditRepository(db)),
    config: {
      demoEmail: env.DEMO_LOGIN_EMAIL,
      demoPassword: env.DEMO_LOGIN_PASSWORD,
      sessionSecret: env.SESSION_SECRET,
    },
  });
}

export async function getSessionCookieToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function getCurrentSession(): Promise<AuthSession | null> {
  const token = await getSessionCookieToken();
  if (!token) return null;
  return getAuthService().getSessionFromToken(token);
}

export function buildSessionCookieOptions(expiresAt?: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt ?? new Date(Date.now() + SESSION_DURATION_MS),
  };
}

export function buildClearedSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
}
