import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";

export const TOKEN_COOKIE = "sp_token";
const TOKEN_MAX_AGE_SEC = 30 * 24 * 60 * 60;
const REFRESH_AFTER_SEC = 15 * 24 * 60 * 60;

type AuthTokenPayload = JWTPayload & {
  profileId: string;
};

function jwtSecret(): Uint8Array {
  return new TextEncoder().encode(env.JWT_SECRET);
}

export async function signAuthToken(profileId: string): Promise<string> {
  return new SignJWT({ profileId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_MAX_AGE_SEC}s`)
    .sign(jwtSecret());
}

export async function verifyAuthToken(token: string): Promise<AuthTokenPayload> {
  const { payload } = await jwtVerify(token, jwtSecret(), { algorithms: ["HS256"] });
  if (!payload.profileId || typeof payload.profileId !== "string") {
    throw new Error("Invalid token payload");
  }
  return payload as AuthTokenPayload;
}

export function extractToken(request: NextRequest): string | null {
  const bearer = request.headers.get("authorization");
  if (bearer?.startsWith("Bearer ")) {
    return bearer.slice("Bearer ".length);
  }
  return request.cookies.get(TOKEN_COOKIE)?.value ?? null;
}

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TOKEN_MAX_AGE_SEC
  });
}

export async function requireAuth(request: NextRequest): Promise<{
  profileId: string;
  shouldRefresh: boolean;
}> {
  const token = extractToken(request);
  if (!token) {
    throw new Error("Missing auth token");
  }
  const payload = await verifyAuthToken(token);
  const now = Math.floor(Date.now() / 1000);
  const issuedAt = typeof payload.iat === "number" ? payload.iat : now;
  const shouldRefresh = now - issuedAt >= REFRESH_AFTER_SEC;
  return {
    profileId: payload.profileId,
    shouldRefresh
  };
}
