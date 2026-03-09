import { create } from "zustand";

type DayInsight = {
  date: string;
  sessionCount: number;
  totalMinutes: number;
};

type ProfileState = {
  profileId: string | null;
  streak: number;
  bestStreak: number;
  totalSessions: number;
  totalMinutes: number;
  weekly: DayInsight[];
  setSummary: (input: {
    profileId: string;
    streak: number;
    totalSessions: number;
    totalMinutes: number;
  }) => void;
  setWeekly: (input: {
    weekly: DayInsight[];
    currentStreak: number;
    bestStreak: number;
  }) => void;
};

export const useProfileStore = create<ProfileState>((set) => ({
  profileId: null,
  streak: 0,
  bestStreak: 0,
  totalSessions: 0,
  totalMinutes: 0,
  weekly: [],
  setSummary: (input) =>
    set({
      profileId: input.profileId,
      streak: input.streak,
      totalSessions: input.totalSessions,
      totalMinutes: input.totalMinutes
    }),
  setWeekly: (input) =>
    set({
      weekly: input.weekly,
      streak: input.currentStreak,
      bestStreak: input.bestStreak
    })
}));
