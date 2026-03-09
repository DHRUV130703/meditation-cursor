import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { createAnonymousSeed, hashString } from "@/lib/utils/crypto";

export async function createOrResumeAnonymousProfile(input: { deviceFingerprint?: string }): Promise<{
  profileId: string;
  anonKeyHash: string;
}> {
  const seed = createAnonymousSeed(input.deviceFingerprint);
  const anonKeyHash = hashString(seed);

  const existing = await prisma.profile.findUnique({
    where: { anonKeyHash },
    select: { id: true }
  });

  if (existing) {
    await prisma.profile.update({
      where: { id: existing.id },
      data: { lastActiveAt: new Date() }
    });
    return { profileId: existing.id, anonKeyHash };
  }

  const created = await prisma.profile.create({
    data: {
      anonKeyHash,
      timezone: env.TIMEZONE_DEFAULT
    },
    select: { id: true }
  });
  return { profileId: created.id, anonKeyHash };
}

export async function getProfileSummary(profileId: string): Promise<{
  profileId: string;
  streak: number;
  totalSessions: number;
  totalMinutes: number;
  createdAt: Date;
}> {
  const [profile, streak, aggregate] = await Promise.all([
    prisma.profile.findUnique({
      where: { id: profileId },
      select: { id: true, createdAt: true }
    }),
    prisma.streakSnapshot.findUnique({
      where: { profileId },
      select: { currentStreak: true }
    }),
    prisma.session.aggregate({
      where: { profileId },
      _count: { _all: true },
      _sum: { durationSec: true }
    })
  ]);

  if (!profile) {
    throw new Error("Profile not found");
  }

  return {
    profileId: profile.id,
    streak: streak?.currentStreak ?? 0,
    totalSessions: aggregate._count._all,
    totalMinutes: Math.floor((aggregate._sum.durationSec ?? 0) / 60),
    createdAt: profile.createdAt
  };
}
