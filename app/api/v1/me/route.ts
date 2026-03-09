import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/response";
import { getProfileSummary } from "@/lib/services/profile-service";
import { getRequestId } from "@/lib/utils/request-id";
import { requireAuth, setAuthCookie, signAuthToken } from "@/lib/auth/jwt";
import { logError, logInfo } from "@/lib/utils/logger";
import { allowDbFallback, isDatabaseUnavailableError } from "@/lib/fallback/db-fallback";
import { fallbackProfileSummary } from "@/lib/fallback/local-store";

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);
  try {
    const auth = await requireAuth(request);
    let profile;
    try {
      profile = await getProfileSummary(auth.profileId);
    } catch (error) {
      if (allowDbFallback() && isDatabaseUnavailableError(error)) {
        const fallback = fallbackProfileSummary(auth.profileId);
        profile = {
          profileId: fallback.profileId,
          streak: fallback.streak,
          totalSessions: fallback.totalSessions,
          totalMinutes: fallback.totalMinutes,
          createdAt: new Date(fallback.createdAt)
        };
        logInfo("profile.me.fallback", { requestId, profileId: auth.profileId });
      } else {
        throw error;
      }
    }
    const response = ok(
      {
        profileId: profile.profileId,
        streak: profile.streak,
        totalSessions: profile.totalSessions,
        totalMinutes: profile.totalMinutes,
        createdAt: profile.createdAt.toISOString()
      },
      requestId
    );
    logInfo("profile.me.read", { requestId, profileId: auth.profileId });

    if (auth.shouldRefresh) {
      const token = await signAuthToken(auth.profileId);
      setAuthCookie(response, token);
    }
    return response;
  } catch (error) {
    logError("profile.me.failed", {
      requestId,
      error: error instanceof Error ? error.message : "unknown"
    });
    return fail(error instanceof Error ? error.message : "Unauthorized", 401, requestId);
  }
}
