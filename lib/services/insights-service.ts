import { prisma } from "@/lib/prisma";
import { shiftDays, toLocalDateString, utcMidnight } from "@/lib/utils/date";

export async function getWeeklyInsights(profileId: string): Promise<{
  days: Array<{ date: string; sessionCount: number; totalMinutes: number }>;
  currentStreak: number;
  bestStreak: number;
}> {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { timezone: true }
  });
  if (!profile) {
    throw new Error("Profile not found");
  }

  const today = new Date();
  const start = shiftDays(today, -6);
  const dayKeys = Array.from({ length: 7 }).map((_, i) =>
    toLocalDateString(shiftDays(start, i), profile.timezone)
  );

  const dailyRows = await prisma.dailyStat.findMany({
    where: {
      profileId,
      date: {
        gte: utcMidnight(new Date(`${dayKeys[0]}T00:00:00.000Z`)),
        lte: utcMidnight(new Date(`${dayKeys[6]}T00:00:00.000Z`))
      }
    }
  });

  const statsByDate = new Map(
    dailyRows.map((row) => [row.date.toISOString().slice(0, 10), row])
  );

  const days = dayKeys.map((date) => {
    const row = statsByDate.get(date);
    return {
      date,
      sessionCount: row?.sessionCount ?? 0,
      totalMinutes: Math.floor((row?.totalDurationSec ?? 0) / 60)
    };
  });

  const streak = await prisma.streakSnapshot.findUnique({
    where: { profileId },
    select: { currentStreak: true, bestStreak: true }
  });

  return {
    days,
    currentStreak: streak?.currentStreak ?? 0,
    bestStreak: streak?.bestStreak ?? 0
  };
}
