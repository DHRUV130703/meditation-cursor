import { z } from "zod";

export const anonymousProfileSchema = z.object({
  deviceFingerprint: z.string().trim().min(6).max(256).optional()
});

export const createSessionSchema = z.object({
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime(),
  durationSec: z.number().int().positive().max(24 * 60 * 60),
  breathPattern: z.string().trim().min(3).max(24),
  presetName: z.string().trim().min(2).max(48),
  theme: z.string().trim().min(2).max(24),
  clientEventId: z.string().uuid().optional()
});

export const sessionsQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
