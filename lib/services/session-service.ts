import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { computeStreakFromDateKeys } from "@/lib/utils/streak";
import { toLocalDateString } from "@/lib/utils/date";

type RecordSessionInput = {
  profileId: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  breathPattern: string;
  presetName: string;
  theme: string;
  clientEventId?: string;
};

export function validateDuration(startedAt: Date, endedAt: Date, durationSec: number): void {
  const elapsed = Math.round((endedAt.getTime() - startedAt.getTime()) / 1000);
  if (elapsed <= 0) {
    throw new Error("Session end time must be after start time");
  }
  if (Math.abs(elapsed - durationSec) > 120) {
    throw new Error("Duration mismatch exceeds tolerance");
  }
}

export async function recordSessionAndRecomputeStreak(input: RecordSessionInput): Promise<{
  sessionId: string;
  streak: number;
  totalSessions: number;
  totalMinutes: number;
}> {
  const startedAt = new Date(input.startedAt);
  const endedAt = new Date(input.endedAt);
  validateDuration(startedAt, endedAt, input.durationSec);

  const profile = await prisma.profile.findUnique({
    where: { id: input.profileId },
    select: { id: true, timezone: true }
  });
  if (!profile) {
    throw new Error("Profile not found");
  }

  const localDateKey = toLocalDateString(startedAt, profile.timezone);
  const localDate = new Date(`${localDateKey}T00:00:00.000Z`);

  const result = await prisma.$transaction(async (tx) => {
    const maybeExisting = input.clientEventId
      ? await tx.session.findUnique({
          where: {
            profileId_clientEventId: {
              profileId: input.profileId,
              clientEventId: input.clientEventId
            }
          }
        })
      : null;

    let sessionId: string;
    if (maybeExisting) {
      sessionId = maybeExisting.id;
    } else {
      const created = await tx.session.create({
        data: {
          profileId: input.profileId,
          startedAt,
          endedAt,
          durationSec: input.durationSec,
          breathPattern: input.breathPattern,
          presetName: input.presetName,
          theme: input.theme,
          clientEventId: input.clientEventId
        },
        select: { id: true }
      });
      sessionId = created.id;

      await tx.dailyStat.upsert({
        where: {
          profileId_date: {
            profileId: input.profileId,
            date: localDate
          }
        },
        update: {
          sessionCount: { increment: 1 },
          totalDurationSec: { increment: input.durationSec }
        },
        create: {
          profileId: input.profileId,
          date: localDate,
          sessionCount: 1,
          totalDurationSec: input.durationSec
        }
      });
    }

    const allDates = await tx.dailyStat.findMany({
      where: { profileId: input.profileId },
      select: { date: true },
      orderBy: { date: "desc" }
    });
    const dateKeys = allDates.map((d) => d.date.toISOString().slice(0, 10));
    const streak = computeStreakFromDateKeys(dateKeys, new Date(), profile.timezone);

    await tx.streakSnapshot.upsert({
      where: { profileId: input.profileId },
      update: {
        currentStreak: streak.currentStreak,
        bestStreak: streak.bestStreak
      },
      create: {
        profileId: input.profileId,
        currentStreak: streak.currentStreak,
        bestStreak: streak.bestStreak
      }
    });

    await tx.profile.update({
      where: { id: input.profileId },
      data: { lastActiveAt: new Date() }
    });

    const aggregate = await tx.session.aggregate({
      where: { profileId: input.profileId },
      _count: { _all: true },
      _sum: { durationSec: true }
    });

    return {
      sessionId,
      streak: streak.currentStreak,
      totalSessions: aggregate._count._all,
      totalMinutes: Math.floor((aggregate._sum.durationSec ?? 0) / 60)
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  return result;
}

export async function listSessions(input: {
  profileId: string;
  from: string;
  to: string;
}): Promise<
  Array<{
    id: string;
    startedAt: string;
    endedAt: string;
    durationSec: number;
    breathPattern: string;
    presetName: string;
    theme: string;
    createdAt: string;
  }>
> {
  const fromDate = new Date(`${input.from}T00:00:00.000Z`);
  const toDate = new Date(`${input.to}T23:59:59.999Z`);
  if (fromDate > toDate) {
    throw new Error("'from' must be before or equal to 'to'");
  }

  const sessions = await prisma.session.findMany({
    where: {
      profileId: input.profileId,
      createdAt: {
        gte: fromDate,
        lte: toDate
      }
    },
    orderBy: { createdAt: "desc" }
  });

  return sessions.map((item) => ({
    id: item.id,
    startedAt: item.startedAt.toISOString(),
    endedAt: item.endedAt.toISOString(),
    durationSec: item.durationSec,
    breathPattern: item.breathPattern,
    presetName: item.presetName,
    theme: item.theme,
    createdAt: item.createdAt.toISOString()
  }));
}
