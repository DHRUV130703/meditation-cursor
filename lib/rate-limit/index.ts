import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextRequest } from "next/server";
import { env } from "@/lib/env";

const memoryStore = new Map<string, { count: number; resetAt: number }>();

const redisLimiter =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Ratelimit({
        redis: new Redis({
          url: env.UPSTASH_REDIS_REST_URL,
          token: env.UPSTASH_REDIS_REST_TOKEN
        }),
        limiter: Ratelimit.slidingWindow(30, "1 m")
      })
    : null;

export async function checkRateLimit(request: NextRequest, keyParts: string[]): Promise<boolean> {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const key = `${ip}:${keyParts.join(":")}`;

  if (redisLimiter) {
    const result = await redisLimiter.limit(key);
    return result.success;
  }

  const now = Date.now();
  const bucket = memoryStore.get(key);
  if (!bucket || now >= bucket.resetAt) {
    memoryStore.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 30) {
    return false;
  }
  bucket.count += 1;
  memoryStore.set(key, bucket);
  return true;
}
