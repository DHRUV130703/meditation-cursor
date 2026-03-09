import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { anonymousProfileSchema } from "@/lib/api/schemas";
import { fail, ok } from "@/lib/api/response";
import { checkRateLimit } from "@/lib/rate-limit";
import { createOrResumeAnonymousProfile } from "@/lib/services/profile-service";
import { getRequestId } from "@/lib/utils/request-id";
import { setAuthCookie, signAuthToken } from "@/lib/auth/jwt";
import { logError, logInfo } from "@/lib/utils/logger";
import { allowDbFallback, isDatabaseUnavailableError } from "@/lib/fallback/db-fallback";
import { createAnonymousSeed, hashString } from "@/lib/utils/crypto";

export async function POST(request: NextRequest) {
  const requestId = getRequestId(request);

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = anonymousProfileSchema.parse(body);
    const allowed = await checkRateLimit(request, ["profiles", "anonymous", parsed.deviceFingerprint ?? "none"]);
    if (!allowed) {
      return fail("Rate limit exceeded", 429, requestId);
    }

    let profileId: string;
    try {
      const profile = await createOrResumeAnonymousProfile({
        deviceFingerprint: parsed.deviceFingerprint
      });
      profileId = profile.profileId;
    } catch (error) {
      if (allowDbFallback() && isDatabaseUnavailableError(error)) {
        const seed = createAnonymousSeed(parsed.deviceFingerprint);
        profileId = `local_${hashString(seed).slice(0, 24)}`;
        logInfo("profile.anonymous.fallback", { requestId, profileId });
      } else {
        throw error;
      }
    }

    const token = await signAuthToken(profileId);

    const response = ok(
      {
        profileId,
        token
      },
      requestId
    );
    logInfo("profile.anonymous.upserted", { requestId, profileId });
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    logError("profile.anonymous.failed", {
      requestId,
      error: error instanceof Error ? error.message : "unknown"
    });
    if (error instanceof ZodError) {
      return fail("Invalid request", 400, requestId, { issues: error.issues });
    }
    return fail("Failed to create anonymous profile", 500, requestId);
  }
}
