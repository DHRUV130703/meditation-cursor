import { shiftDays, toLocalDateString, utcMidnight } from "@/lib/utils/date";

export type StreakResult = {
  currentStreak: number;
  bestStreak: number;
};

export function computeStreakFromDateKeys(
  dateKeysDesc: string[],
  today: Date,
  timeZone: string
): StreakResult {
  if (dateKeysDesc.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const uniqueDesc = [...new Set(dateKeysDesc)].sort((a, b) => (a < b ? 1 : -1));
  const uniqueAsc = [...uniqueDesc].reverse();
  const dateSet = new Set(uniqueAsc);

  let bestStreak = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of uniqueAsc) {
    const date = utcMidnight(new Date(`${key}T00:00:00.000Z`));
    if (!prev) {
      run = 1;
    } else {
      const expected = shiftDays(prev, 1).toISOString().slice(0, 10);
      run = expected === key ? run + 1 : 1;
    }
    bestStreak = Math.max(bestStreak, run);
    prev = date;
  }

  const todayKey = toLocalDateString(today, timeZone);
  const yesterdayKey = toLocalDateString(shiftDays(today, -1), timeZone);
  const hasToday = dateSet.has(todayKey);
  const hasYesterday = dateSet.has(yesterdayKey);
  if (!hasToday && !hasYesterday) {
    return { currentStreak: 0, bestStreak };
  }

  const start = hasToday ? todayKey : yesterdayKey;
  let currentStreak = 0;
  let cursor = start;
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    const d = utcMidnight(new Date(`${cursor}T00:00:00.000Z`));
    cursor = shiftDays(d, -1).toISOString().slice(0, 10);
  }

  return { currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
}
