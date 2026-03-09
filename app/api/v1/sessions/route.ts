import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { fail, ok } from "@/lib/api/response";
import { createSessionSchema, sessionsQuerySchema } from "@/lib/api/schemas";
import { requireAuth, setAuthCookie, signAuthToken } from "@/lib/auth/jwt";
import { checkRateLimit } from "@/lib/rate-limit";
import { listSessions, recordSessionAndRecomputeStreak } from "@/lib/services/session-service";
import { getRequestId } from "@/lib/utils/request-id";
import { logError, logInfo } from "@/lib/utils/logger";
import { allowDbFallback, isDatabaseUnavailableError } from "@/lib/fallback/db-fallback";
import {
  fallbackListSessions,
  fallbackProfileSummary,
  fallbackRecordSession
} from "@/lib/fallback/local-store";

export async function POST(request: NextRequest) {
  const requestId = getRequestId(request);
  try {
    const auth = await requireAuth(request);
    const body = await request.json();
    const parsed = createSessionSchema.parse(body);

    const allowed = await checkRateLimit(request, ["sessions", auth.profileId]);
    if (!allowed) {
      return fail("Rate limit exceeded", 429, requestId);
    }

    let result;
    try {
      result = await recordSessionAndRecomputeStreak({
        profileId: auth.profileId,
        startedAt: parsed.startedAt,
        endedAt: parsed.endedAt,
        durationSec: parsed.durationSec,
        breathPattern: parsed.breathPattern,
        presetName: parsed.presetName,
        theme: parsed.theme,
        clientEventId: parsed.clientEventId
      });
    } catch (error) {
      if (allowDbFallback() && isDatabaseUnavailableError(error)) {
        const session = fallbackRecordSession(auth.profileId, {
          startedAt: parsed.startedAt,
          endedAt: parsed.endedAt,
          durationSec: parsed.durationSec,
          breathPattern: parsed.breathPattern,
          presetName: parsed.presetName,
          theme: parsed.theme
        });
        const summary = fallbackProfileSummary(auth.profileId);
        result = {
          sessionId: session.id,
          streak: summary.streak,
          totalSessions: summary.totalSessions,
          totalMinutes: summary.totalMinutes
        };
        logInfo("sessions.create.fallback", { requestId, profileId: auth.profileId });
      } else {
        throw error;
      }
    }

    const response = ok(result, requestId);
    logInfo("sessions.created", {
      requestId,
      profileId: auth.profileId,
      sessionId: result.sessionId
    });
    if (auth.shouldRefresh) {
      const token = await signAuthToken(auth.profileId);
      setAuthCookie(response, token);
    }
    return response;
  } catch (error) {
    logError("sessions.create.failed", {
      requestId,
      error: error instanceof Error ? error.message : "unknown"
    });
    if (error instanceof ZodError) {
      return fail("Invalid request", 400, requestId, { issues: error.issues });
    }
    return fail(error instanceof Error ? error.message : "Failed to record session", 400, requestId);
  }
}

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);
  try {
    const auth = await requireAuth(request);
    const query = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = sessionsQuerySchema.parse(query);
    let items;
    try {
      items = await listSessions({
        profileId: auth.profileId,
        from: parsed.from,
        to: parsed.to
      });
    } catch (error) {
      if (allowDbFallback() && isDatabaseUnavailableError(error)) {
        items = fallbackListSessions(auth.profileId, parsed.from, parsed.to);
        logInfo("sessions.list.fallback", { requestId, profileId: auth.profileId });
      } else {
        throw error;
      }
    }
    const response = ok({ items }, requestId);
    logInfo("sessions.list.read", {
      requestId,
      profileId: auth.profileId,
      count: items.length
    });
    if (auth.shouldRefresh) {
      const token = await signAuthToken(auth.profileId);
      setAuthCookie(response, token);
    }
    return response;
  } catch (error) {
    logError("sessions.list.failed", {
      requestId,
      error: error instanceof Error ? error.message : "unknown"
    });
    if (error instanceof ZodError) {
      return fail("Invalid query", 400, requestId, { issues: error.issues });
    }
    return fail(error instanceof Error ? error.message : "Unauthorized", 401, requestId);
  }
}
