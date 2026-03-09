import { createHash, randomUUID } from "node:crypto";

export function hashString(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function createAnonymousSeed(deviceFingerprint?: string): string {
  return deviceFingerprint?.trim() || randomUUID();
}
