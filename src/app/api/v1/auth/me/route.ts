import { getCurrentSession } from "@/lib/auth-session";
import { jsonData, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return jsonError("UNAUTHENTICATED", "Not signed in", 401);
    }

    return jsonData({
      user: session.user,
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt.toISOString(),
    });
  } catch (error) {
    console.error("Auth me error:", error instanceof Error ? error.message : "unknown");
    return jsonError("INTERNAL", "Unable to verify session", 500);
  }
}
