import { create } from "zustand";

type SessionState = {
  isRunning: boolean;
  durationMin: number;
  pattern: string;
  remainingSec: number;
  phase: "Inhale" | "Hold" | "Exhale";
  startedAt: string | null;
  setStartedAt: (startedAt: string | null) => void;
  setDuration: (minutes: number) => void;
  setPattern: (pattern: string) => void;
  start: () => void;
  pause: () => void;
  setRemainingSec: (sec: number) => void;
  setPhase: (phase: "Inhale" | "Hold" | "Exhale") => void;
  complete: () => void;
  reset: () => void;
};

export const useSessionStore = create<SessionState>((set, get) => ({
  isRunning: false,
  durationMin: 5,
  pattern: "4-4-6",
  remainingSec: 5 * 60,
  phase: "Inhale",
  startedAt: null,
  setStartedAt: (startedAt) => set({ startedAt }),
  setDuration: (minutes) =>
    set((state) =>
      state.isRunning ? state : { durationMin: minutes, remainingSec: minutes * 60 }
    ),
  setPattern: (pattern) => set({ pattern }),
  start: () =>
    set((state) => ({
      isRunning: true,
      startedAt: state.startedAt ?? new Date().toISOString()
    })),
  pause: () => set({ isRunning: false }),
  setRemainingSec: (remainingSec) => set({ remainingSec }),
  setPhase: (phase) => set({ phase }),
  complete: () =>
    set({
      isRunning: false,
      remainingSec: 0
    }),
  reset: () => {
    const duration = get().durationMin;
    set({
      isRunning: false,
      remainingSec: duration * 60,
      phase: "Inhale",
      startedAt: null
    });
  }
}));
