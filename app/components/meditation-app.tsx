"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ensureAnonymousProfile, getMe, getWeeklyInsights, postSession } from "@/lib/api/client";
import { enqueueSession, flushOfflineQueue } from "@/lib/api/offline-queue";
import { useProfileStore } from "@/lib/stores/profile-store";
import { useSessionStore } from "@/lib/stores/session-store";
import { trackEvent } from "@/lib/telemetry/posthog-client";

const PHASES = ["Inhale", "Hold", "Exhale"] as const;

function formatTime(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const min = String(Math.floor(safe / 60)).padStart(2, "0");
  const sec = String(safe % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

function parsePattern(pattern: string): [number, number, number] {
  const [inhale, hold, exhale] = pattern.split("-").map((n) => Number(n));
  return [inhale, hold, exhale];
}

function dayShort(dateString: string): string {
  return new Date(`${dateString}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "short"
  });
}

export function MeditationApp() {
  const [status, setStatus] = useState("Initializing...");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState("dawn");

  const profileId = useProfileStore((s) => s.profileId);
  const streak = useProfileStore((s) => s.streak);
  const totalSessions = useProfileStore((s) => s.totalSessions);
  const totalMinutes = useProfileStore((s) => s.totalMinutes);
  const weekly = useProfileStore((s) => s.weekly);
  const setSummary = useProfileStore((s) => s.setSummary);
  const setWeekly = useProfileStore((s) => s.setWeekly);

  const isRunning = useSessionStore((s) => s.isRunning);
  const durationMin = useSessionStore((s) => s.durationMin);
  const pattern = useSessionStore((s) => s.pattern);
  const remainingSec = useSessionStore((s) => s.remainingSec);
  const phase = useSessionStore((s) => s.phase);
  const startedAt = useSessionStore((s) => s.startedAt);
  const setDuration = useSessionStore((s) => s.setDuration);
  const setPattern = useSessionStore((s) => s.setPattern);
  const start = useSessionStore((s) => s.start);
  const pause = useSessionStore((s) => s.pause);
  const setRemainingSec = useSessionStore((s) => s.setRemainingSec);
  const setPhase = useSessionStore((s) => s.setPhase);
  const complete = useSessionStore((s) => s.complete);
  const setStartedAt = useSessionStore((s) => s.setStartedAt);
  const reset = useSessionStore((s) => s.reset);

  const endTimeRef = useRef<number | null>(null);
  const breathTimeoutRef = useRef<number | null>(null);
  const phaseRef = useRef(phase);

  const patternSeconds = useMemo(() => parsePattern(pattern), [pattern]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        await ensureAnonymousProfile();
        await flushOfflineQueue();
        const [me, weeklyInsights] = await Promise.all([getMe(), getWeeklyInsights()]);
        if (!mounted) return;
        setSummary({
          profileId: me.profileId,
          streak: me.streak,
          totalSessions: me.totalSessions,
          totalMinutes: me.totalMinutes
        });
        setWeekly({
          weekly: weeklyInsights.days,
          currentStreak: weeklyInsights.currentStreak,
          bestStreak: weeklyInsights.bestStreak
        });
        trackEvent("streak_viewed", { streak: weeklyInsights.currentStreak });
        setStatus("Ready");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Failed to initialize");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [setSummary, setWeekly]);

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineQueue();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  useEffect(() => {
    if (!isRunning) {
      if (breathTimeoutRef.current) {
        window.clearTimeout(breathTimeoutRef.current);
      }
      return;
    }

    let phaseIndex = PHASES.indexOf(phaseRef.current);
    const runBreath = () => {
      const durationSec = Math.max(patternSeconds[phaseIndex], 1);
      breathTimeoutRef.current = window.setTimeout(() => {
        phaseIndex = (phaseIndex + 1) % PHASES.length;
        setPhase(PHASES[phaseIndex]);
        runBreath();
      }, durationSec * 1000);
    };

    runBreath();
    return () => {
      if (breathTimeoutRef.current) {
        window.clearTimeout(breathTimeoutRef.current);
      }
    };
  }, [isRunning, patternSeconds, setPhase]);

  useEffect(() => {
    if (!isRunning) return;
    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + remainingSec * 1000;
    }

    const timer = window.setInterval(() => {
      if (!endTimeRef.current) return;
      const remaining = Math.ceil((endTimeRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        complete();
        endTimeRef.current = null;
        setStatus("Session complete");
      } else {
        setRemainingSec(remaining);
      }
    }, 250);

    return () => {
      window.clearInterval(timer);
    };
  }, [isRunning, remainingSec, setRemainingSec, complete]);

  useEffect(() => {
    if (remainingSec !== 0 || isRunning || !startedAt) return;
    const completedStartedAt = startedAt;

    async function persistCompletion() {
      setSaving(true);
      const endedAt = new Date().toISOString();
      const payload = {
        startedAt: completedStartedAt,
        endedAt,
        durationSec: durationMin * 60,
        breathPattern: pattern,
        presetName: `${durationMin} min`,
        theme,
        clientEventId: crypto.randomUUID()
      };

      try {
        const result = await postSession(payload);
        setSummary({
          profileId: profileId ?? "",
          streak: result.streak,
          totalSessions: result.totalSessions,
          totalMinutes: result.totalMinutes
        });
        const weeklyInsights = await getWeeklyInsights();
        setWeekly({
          weekly: weeklyInsights.days,
          currentStreak: weeklyInsights.currentStreak,
          bestStreak: weeklyInsights.bestStreak
        });
        trackEvent("session_completed", {
          durationSec: payload.durationSec,
          streak: result.streak
        });
        setStatus("Session saved");
      } catch {
        enqueueSession(payload);
        setStatus("Saved offline. Will retry sync.");
      } finally {
        setSaving(false);
        setStartedAt(null);
      }
    }

    void persistCompletion();
  }, [
    remainingSec,
    isRunning,
    startedAt,
    durationMin,
    pattern,
    theme,
    profileId,
    setSummary,
    setWeekly,
    setStartedAt
  ]);

  const maxMinutes = Math.max(1, ...weekly.map((d) => d.totalMinutes));

  function handleStart() {
    if (remainingSec <= 0) {
      reset();
    }
    if (!startedAt) {
      setStartedAt(new Date().toISOString());
    }
    endTimeRef.current = Date.now() + remainingSec * 1000;
    start();
    trackEvent("session_started", {
      durationSec: durationMin * 60,
      pattern
    });
    setStatus("In progress");
  }

  function handlePause() {
    pause();
    endTimeRef.current = null;
    setStatus("Paused");
  }

  function handleReset() {
    reset();
    endTimeRef.current = null;
    setStatus("Ready");
  }

  return (
    <main className="page">
      <section className="panel header">
        <h1>Stillpoint</h1>
        <p>Minimal meditation with durable progress and weekly insights.</p>
      </section>

      <section className="grid">
        <article className="panel">
          <div className="field">
            <label htmlFor="duration">Duration</label>
            <select
              id="duration"
              value={durationMin}
              onChange={(e) => setDuration(Number(e.target.value))}
              disabled={isRunning}
            >
              <option value={3}>3 minutes</option>
              <option value={5}>5 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={15}>15 minutes</option>
            </select>
          </div>

          <div className="field" style={{ marginTop: "0.75rem" }}>
            <label htmlFor="pattern">Breath Pattern</label>
            <select
              id="pattern"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              disabled={isRunning}
            >
              <option value="4-4-6">4-4-6</option>
              <option value="4-2-4">4-2-4</option>
              <option value="5-0-5">5-0-5</option>
              <option value="6-2-6">6-2-6</option>
            </select>
          </div>

          <div className="field" style={{ marginTop: "0.75rem" }}>
            <label htmlFor="theme">Theme</label>
            <select id="theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
              <option value="dawn">Dawn</option>
              <option value="forest">Forest</option>
              <option value="midnight">Midnight</option>
            </select>
          </div>

          <div className="timer">
            <div className={`orb ${phase.toLowerCase()}`}>{phase}</div>
            <div className="time">{formatTime(remainingSec)}</div>
          </div>

          <div className="row">
            <button className="primary" onClick={handleStart} disabled={isRunning || saving || loading}>
              Start
            </button>
            <button onClick={handlePause} disabled={!isRunning}>
              Pause
            </button>
            <button onClick={handleReset} disabled={isRunning}>
              Reset
            </button>
          </div>
          <p className="status">{loading ? "Loading..." : saving ? "Saving..." : status}</p>
        </article>

        <article className="panel">
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Insights</h2>
          <div className="kpis">
            <div className="kpi">
              <p className="label">Current streak</p>
              <p className="value">{streak} day(s)</p>
            </div>
            <div className="kpi">
              <p className="label">Sessions</p>
              <p className="value">{totalSessions}</p>
            </div>
            <div className="kpi">
              <p className="label">Total minutes</p>
              <p className="value">{totalMinutes}</p>
            </div>
          </div>
          <div className="week">
            <div className="bars">
              {weekly.map((day) => {
                const height = Math.max(8, Math.round((day.totalMinutes / maxMinutes) * 100));
                return (
                  <div key={day.date}>
                    <div className="bar" style={{ height: `${height}px` }} />
                    <div className="bar-label">{dayShort(day.date)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
