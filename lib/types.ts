export type BreathPattern = "4-4-6" | "4-2-4" | "5-0-5" | "6-2-6";
export type ThemeName = "dawn" | "forest" | "midnight";

export type SessionDTO = {
  id: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  breathPattern: string;
  presetName: string;
  theme: string;
  createdAt: string;
};

export type ProfileSummaryDTO = {
  profileId: string;
  streak: number;
  totalSessions: number;
  totalMinutes: number;
  createdAt: string;
};
