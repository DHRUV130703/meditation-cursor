import React, { useEffect, useMemo, useState } from "react";

const PHASE_NAMES = ["Inhale", "Hold", "Exhale"];

const quotes = [
  "Stillness is where clarity gathers.",
  "One conscious breath can reset a difficult moment.",
  "Peace is not elsewhere; it begins with attention.",
  "Calm is a skill, practiced one inhale at a time.",
  "The quiet mind makes wiser decisions.",
];

function getInitialStats() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("stillpoint_stats");
  return raw
    ? JSON.parse(raw)
    : { sessionsDone: 0, streak: 0, lastCompletedDate: null, theme: "dawn" };
}

export function App() {
  const [minutes, setMinutes] = useState(5);
  const [pattern, setPattern] = useState("4-4-6");
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(minutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [status, setStatus] = useState("Ready to begin");
  const [stats, setStats] = useState(getInitialStats);
  const [quote, setQuote] = useState("");
  const [theme, setTheme] = useState((getInitialStats() || {}).theme || "dawn");
  const [ambientEnabled, setAmbientEnabled] = useState(false);

  const phaseName = PHASE_NAMES[phaseIndex];

  const [audioCtx, setAudioCtx] = useState(null);
  const [gainNode, setGainNode] = useState(null);

  const patternParts = useMemo(
    () => pattern.split("-").map((p) => Number(p) || 1),
    [pattern]
  );

  useEffect(() => {
    document.body.setAttribute("data-theme", theme);
    setStats((prev) => {
      const next = { ...(prev || {}), theme };
      if (typeof window !== "undefined") {
        window.localStorage.setItem("stillpoint_stats", JSON.stringify(next));
      }
      return next;
    });
  }, [theme]);

  useEffect(() => {
    if (!isRunning) setRemainingSeconds(minutes * 60);
  }, [minutes, isRunning]);

  useEffect(() => {
    setQuote(quotes[Math.floor(Math.random() * quotes.length)]);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let userId = window.localStorage.getItem("stillpoint_user_id");
    if (!userId) {
      userId = "anon_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      window.localStorage.setItem("stillpoint_user_id", userId);
    }
  }, []);

  useEffect(() => {
    if (!isRunning) return;

    const initialSeconds = remainingSeconds <= 0 ? minutes * 60 : remainingSeconds;
    setRemainingSeconds(initialSeconds);
    const endAt = Date.now() + initialSeconds * 1000;

    const interval = setInterval(() => {
      const secondsLeft = Math.ceil((endAt - Date.now()) / 1000);
      if (secondsLeft <= 0) {
        setRemainingSeconds(0);
        setIsRunning(false);
        setStatus("Session complete");
        completeSession();
        clearInterval(interval);
      } else {
        setRemainingSeconds(secondsLeft);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning) return;

    const duration = patternParts[phaseIndex] || 1;

    const timeout = setTimeout(() => {
      setPhaseIndex((prev) => (prev + 1) % 3);
    }, duration * 1000);

    return () => clearTimeout(timeout);
  }, [isRunning, patternParts, phaseIndex]);

  function formatTime(totalSeconds) {
    const min = String(Math.floor(Math.max(0, totalSeconds) / 60)).padStart(2, "0");
    const sec = String(Math.max(0, totalSeconds) % 60).padStart(2, "0");
    return `${min}:${sec}`;
  }

  function completeSession() {
    setPhaseIndex(0);
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    setStats((prev) => {
      const base = prev || {
        sessionsDone: 0,
        streak: 0,
        lastCompletedDate: null,
        theme,
      };
      const next = { ...base };
      next.sessionsDone += 1;
      if (next.lastCompletedDate === today) {
        // already counted today
      } else if (next.lastCompletedDate === yesterday) {
        next.streak += 1;
      } else {
        next.streak = 1;
      }
      next.lastCompletedDate = today;

      if (typeof window !== "undefined") {
        window.localStorage.setItem("stillpoint_stats", JSON.stringify(next));
      }
      return next;
    });

    setQuote(quotes[Math.floor(Math.random() * quotes.length)]);

    const userId =
      (typeof window !== "undefined" && window.localStorage.getItem("stillpoint_user_id")) ||
      "";
    fetch("/api/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(userId ? { "x-stillpoint-user": userId } : {}),
      },
      body: JSON.stringify({
        durationMinutes: minutes,
        pattern,
      }),
    }).catch(() => {});
  }

  function handleStart() {
    if (isRunning) return;
    if (remainingSeconds <= 0) {
      setRemainingSeconds(minutes * 60);
    }
    setStatus("In progress");
    setIsRunning(true);
  }

  function handlePause() {
    if (!isRunning) return;
    setIsRunning(false);
    setStatus("Paused");
  }

  function handleReset() {
    setIsRunning(false);
    setRemainingSeconds(minutes * 60);
    setPhaseIndex(0);
    setStatus("Ready to begin");
  }

  function initAudio() {
    if (audioCtx && gainNode) return { audioCtx, gainNode };
    if (typeof window === "undefined") return {};
    const ctx = new window.AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 147;
    gain.gain.value = 0.0001;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    setAudioCtx(ctx);
    setGainNode(gain);
    return { audioCtx: ctx, gainNode: gain };
  }

  function toggleAmbient() {
    const { audioCtx: ctx, gainNode: gain } = initAudio();
    if (!ctx || !gain) return;
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    setAmbientEnabled((prev) => {
      const enabled = !prev;
      const target = enabled ? 0.025 : 0.0001;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.4);
      return enabled;
    });
  }

  return (
    <>
      <div className="grain" />
      <main className="app">
        <header className="hero panel">
          <p className="kicker">Mindful Sessions</p>
          <h1>Stillpoint</h1>
          <p className="lead">
            Take a guided pause with calming breath pacing, ambient tone, and a
            daily consistency tracker.
          </p>
          <div className="theme-picker" role="group" aria-label="Theme Picker">
            {["dawn", "forest", "midnight"].map((t) => (
              <button
                key={t}
                className={`theme-btn ${theme === t ? "is-active" : ""}`}
                onClick={() => setTheme(t)}
                data-theme={t}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </header>

        <section className="session panel">
          <div className="session-head">
            <h2>Session</h2>
            <p>{status}</p>
          </div>

          <div className="control-row">
            <label htmlFor="minutes">Duration</label>
            <select
              id="minutes"
              value={minutes}
              onChange={(e) => {
                if (isRunning) return;
                const value = Number(e.target.value);
                setMinutes(value);
                setRemainingSeconds(value * 60);
              }}
            >
              <option value={3}>3 min Reset</option>
              <option value={5}>5 min Calm</option>
              <option value={10}>10 min Focus</option>
              <option value={15}>15 min Deep</option>
            </select>
          </div>

          <div className="control-row">
            <label htmlFor="pattern">Breath pattern</label>
            <select
              id="pattern"
              value={pattern}
              onChange={(e) => {
                setPattern(e.target.value);
                setPhaseIndex(0);
              }}
            >
              <option value="4-4-6">4 / 4 / 6</option>
              <option value="4-2-4">4 / 2 / 4</option>
              <option value="5-0-5">5 / 0 / 5</option>
              <option value="6-2-6">6 / 2 / 6</option>
            </select>
          </div>

          <div className="timer-wrap">
            <div
              id="orb"
              className={`orb ${
                phaseName === "Inhale"
                  ? "is-inhale"
                  : phaseName === "Hold"
                    ? "is-hold"
                    : phaseName === "Exhale"
                      ? "is-exhale"
                      : ""
              }`}
              aria-live="polite"
            >
              <span id="phase">{phaseName}</span>
            </div>
            <div className="timer">
              <p id="timeRemaining">{formatTime(remainingSeconds)}</p>
            </div>
          </div>

          <div className="actions">
            <button id="startBtn" className="primary" onClick={handleStart}>
              Start
            </button>
            <button id="pauseBtn" onClick={handlePause}>
              Pause
            </button>
            <button id="resetBtn" onClick={handleReset}>
              Reset
            </button>
          </div>
        </section>

        <section className="insights panel">
          <h2>Insights</h2>
          <div className="cards">
            <article className="card">
              <p className="label">Current streak</p>
              <p className="value">
                {stats?.streak ?? 0} day{(stats?.streak ?? 0) === 1 ? "" : "s"}
              </p>
            </article>
            <article className="card">
              <p className="label">Sessions completed</p>
              <p className="value">{stats?.sessionsDone ?? 0}</p>
            </article>
            <article className="card">
              <p className="label">Ambient tone</p>
              <button
                id="toneBtn"
                className="tone-btn"
                onClick={toggleAmbient}
              >
                {ambientEnabled ? "Disable" : "Enable"}
              </button>
            </article>
          </div>
          <blockquote>{quote}</blockquote>
        </section>
      </main>
    </>
  );
}
