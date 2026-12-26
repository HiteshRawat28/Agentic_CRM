import { and, eq, gt } from "drizzle-orm";
import type { Database } from "@/db";
import { sessions, users } from "@/db/schema";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: "admin" | "manager" | "sales_rep";
  isActive: boolean;
}

export interface SessionWithUser {
  sessionId: string;
  tokenHash: string;
  expiresAt: Date;
  user: UserRecord;
}

export interface AuthRepository {
  findActiveUserByEmail(email: string): Promise<UserRecord | null>;
  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<{ id: string; expiresAt: Date }>;
  findValidSessionByTokenHash(
    tokenHash: string,
    now: Date,
  ): Promise<SessionWithUser | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
}

function asRole(role: string): UserRecord["role"] {
  if (role === "admin" || role === "manager" || role === "sales_rep") {
    return role;
  }
  throw new Error(`Unexpected user role in database: ${role}`);
}

export function createAuthRepository(db: Database): AuthRepository {
  return {
    async findActiveUserByEmail(email) {
      const rows = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          isActive: users.isActive,
        })
        .from(users)
        .where(and(eq(users.email, email), eq(users.isActive, true)))
        .limit(1);

      const row = rows[0];
      if (!row) return null;
      return { ...row, role: asRole(row.role) };
    },

    async createSession(input) {
      const rows = await db
        .insert(sessions)
        .values({
          userId: input.userId,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        })
        .returning({ id: sessions.id, expiresAt: sessions.expiresAt });

      const row = rows[0];
      if (!row) {
        throw new Error("Failed to create session");
      }
      return row;
    },

    async findValidSessionByTokenHash(tokenHash, now) {
      const rows = await db
        .select({
          sessionId: sessions.id,
          tokenHash: sessions.tokenHash,
          expiresAt: sessions.expiresAt,
          userId: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          isActive: users.isActive,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(
          and(
            eq(sessions.tokenHash, tokenHash),
            gt(sessions.expiresAt, now),
            eq(users.isActive, true),
          ),
        )
        .limit(1);

      const row = rows[0];
      if (!row) return null;

      return {
        sessionId: row.sessionId,
        tokenHash: row.tokenHash,
        expiresAt: row.expiresAt,
        user: {
          id: row.userId,
          email: row.email,
          name: row.name,
          role: asRole(row.role),
          isActive: row.isActive,
        },
      };
    },

    async deleteSessionByTokenHash(tokenHash) {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    },
  };
}
