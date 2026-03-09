import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/response";
import { requireAuth, setAuthCookie, signAuthToken } from "@/lib/auth/jwt";
import { getWeeklyInsights } from "@/lib/services/insights-service";
import { getRequestId } from "@/lib/utils/request-id";
import { logError, logInfo } from "@/lib/utils/logger";
import { allowDbFallback, isDatabaseUnavailableError } from "@/lib/fallback/db-fallback";
import { fallbackWeeklyInsights } from "@/lib/fallback/local-store";

export async function GET(request: NextRequest) {
    const requestId = getRequestId(request);
  try {
    const auth = await requireAuth(request);
    let insights;
    try {
      insights = await getWeeklyInsights(auth.profileId);
    } catch (error) {
      if (allowDbFallback() && isDatabaseUnavailableError(error)) {
        insights = fallbackWeeklyInsights(auth.profileId);
        logInfo("insights.weekly.fallback", { requestId, profileId: auth.profileId });
      } else {
        throw error;
      }
    }
    logInfo("insights.weekly.read", {
      requestId,
      profileId: auth.profileId
    });
    const response = ok(insights, requestId);
    if (auth.shouldRefresh) {
      const token = await signAuthToken(auth.profileId);
      setAuthCookie(response, token);
    }
    return response;
  } catch (error) {
    logError("insights.weekly.failed", {
      requestId,
      error: error instanceof Error ? error.message : "unknown"
    });
    return fail(error instanceof Error ? error.message : "Unauthorized", 401, requestId);
  }
}
