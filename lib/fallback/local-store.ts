import { shiftDays } from "@/lib/utils/date";

type SessionLike = {
  id: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  breathPattern: string;
  presetName: string;
  theme: string;
  createdAt: string;
};

type FallbackProfile = {
  sessions: SessionLike[];
};

const store = new Map<string, FallbackProfile>();

function getProfile(profileId: string): FallbackProfile {
  const existing = store.get(profileId);
  if (existing) return existing;
  const created: FallbackProfile = { sessions: [] };
  store.set(profileId, created);
  return created;
}

export function fallbackRecordSession(profileId: string, input: Omit<SessionLike, "id" | "createdAt">) {
  const profile = getProfile(profileId);
  const session: SessionLike = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...input
  };
  profile.sessions.push(session);
  return session;
}

export function fallbackProfileSummary(profileId: string): {
  profileId: string;
  streak: number;
  totalSessions: number;
  totalMinutes: number;
  createdAt: string;
} {
  const sessions = getProfile(profileId).sessions;
  const totalDuration = sessions.reduce((sum, s) => sum + s.durationSec, 0);

  const byDay = new Set(sessions.map((s) => s.startedAt.slice(0, 10)));
  const today = new Date().toISOString().slice(0, 10);
  let streak = 0;
  let cursor = today;
  while (byDay.has(cursor)) {
    streak += 1;
    const d = new Date(`${cursor}T00:00:00.000Z`);
    cursor = shiftDays(d, -1).toISOString().slice(0, 10);
  }

  return {
    profileId,
    streak,
    totalSessions: sessions.length,
    totalMinutes: Math.floor(totalDuration / 60),
    createdAt: sessions[0]?.createdAt ?? new Date().toISOString()
  };
}

export function fallbackWeeklyInsights(profileId: string): {
  days: Array<{ date: string; sessionCount: number; totalMinutes: number }>;
  currentStreak: number;
  bestStreak: number;
} {
  const sessions = getProfile(profileId).sessions;
  const today = new Date();
  const start = shiftDays(today, -6);
  const days = Array.from({ length: 7 }).map((_, i) => {
    const day = shiftDays(start, i).toISOString().slice(0, 10);
    const daySessions = sessions.filter((s) => s.startedAt.slice(0, 10) === day);
    return {
      date: day,
      sessionCount: daySessions.length,
      totalMinutes: Math.floor(daySessions.reduce((sum, s) => sum + s.durationSec, 0) / 60)
    };
  });

  return {
    days,
    currentStreak: fallbackProfileSummary(profileId).streak,
    bestStreak: fallbackProfileSummary(profileId).streak
  };
}

export function fallbackListSessions(profileId: string, from: string, to: string): SessionLike[] {
  const fromDate = new Date(`${from}T00:00:00.000Z`);
  const toDate = new Date(`${to}T23:59:59.999Z`);
  return getProfile(profileId).sessions
    .filter((s) => {
      const createdAt = new Date(s.createdAt);
      return createdAt >= fromDate && createdAt <= toDate;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
