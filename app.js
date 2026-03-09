const body = document.body;
const minutesSelect = document.getElementById("minutes");
const patternSelect = document.getElementById("pattern");
const phaseEl = document.getElementById("phase");
const orbEl = document.getElementById("orb");
const timeEl = document.getElementById("timeRemaining");
const statusEl = document.getElementById("sessionStatus");
const streakEl = document.getElementById("streak");
const sessionsDoneEl = document.getElementById("sessionsDone");
const quoteEl = document.getElementById("quote");
const toneBtn = document.getElementById("toneBtn");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");
const themeButtons = [...document.querySelectorAll(".theme-btn")];

let sessionTimer = null;
let breathTimer = null;
let endTimestamp = null;
let remainingSeconds = Number(minutesSelect.value) * 60;
let isRunning = false;
let breathPhaseIndex = 0;

let audioCtx = null;
let oscillator = null;
let gainNode = null;
let ambientEnabled = false;

const quotes = [
  "Stillness is where clarity gathers.",
  "One conscious breath can reset a difficult moment.",
  "Peace is not elsewhere; it begins with attention.",
  "Calm is a skill, practiced one inhale at a time.",
  "The quiet mind makes wiser decisions."
];

const PHASE_NAMES = ["Inhale", "Hold", "Exhale"];

function getPattern() {
  const [inhale, hold, exhale] = patternSelect.value.split("-").map(Number);
  return [inhale, hold, exhale];
}

function formatTime(totalSeconds) {
  const min = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const sec = String(totalSeconds % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

function updateTimeDisplay() {
  timeEl.textContent = formatTime(Math.max(remainingSeconds, 0));
}

function getStats() {
  const raw = localStorage.getItem("stillpoint_stats");
  return raw
    ? JSON.parse(raw)
    : { sessionsDone: 0, streak: 0, lastCompletedDate: null, theme: "dawn" };
}

function saveStats(stats) {
  localStorage.setItem("stillpoint_stats", JSON.stringify(stats));
}

function refreshStatsUI() {
  const stats = getStats();
  streakEl.textContent = `${stats.streak} day${stats.streak === 1 ? "" : "s"}`;
  sessionsDoneEl.textContent = String(stats.sessionsDone);
}

function randomQuote() {
  quoteEl.textContent = quotes[Math.floor(Math.random() * quotes.length)];
}

function setTheme(theme) {
  body.setAttribute("data-theme", theme);
  themeButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.theme === theme);
  });
  const stats = getStats();
  stats.theme = theme;
  saveStats(stats);
}

function setOrbPhaseClass(phaseName) {
  orbEl.classList.remove("is-inhale", "is-hold", "is-exhale");
  if (phaseName === "Inhale") orbEl.classList.add("is-inhale");
  if (phaseName === "Hold") orbEl.classList.add("is-hold");
  if (phaseName === "Exhale") orbEl.classList.add("is-exhale");
}

function advanceBreathCycle() {
  clearTimeout(breathTimer);
  const pattern = getPattern();
  const duration = pattern[breathPhaseIndex];
  const phaseName = PHASE_NAMES[breathPhaseIndex];

  phaseEl.textContent = phaseName;
  setOrbPhaseClass(phaseName);

  breathPhaseIndex = (breathPhaseIndex + 1) % 3;
  breathTimer = setTimeout(advanceBreathCycle, Math.max(1, duration) * 1000);
}

function stopBreathCycle() {
  clearTimeout(breathTimer);
  orbEl.classList.remove("is-inhale", "is-hold", "is-exhale");
  phaseEl.textContent = "Inhale";
}

function completeSession() {
  stopSession(false);
  remainingSeconds = 0;
  updateTimeDisplay();
  statusEl.textContent = "Session complete";

  const stats = getStats();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  stats.sessionsDone += 1;
  if (stats.lastCompletedDate === today) {
    // Session already counted for streak today.
  } else if (stats.lastCompletedDate === yesterday) {
    stats.streak += 1;
  } else {
    stats.streak = 1;
  }
  stats.lastCompletedDate = today;
  saveStats(stats);
  refreshStatsUI();
  randomQuote();
}

function tickSession() {
  const now = Date.now();
  remainingSeconds = Math.ceil((endTimestamp - now) / 1000);
  updateTimeDisplay();
  if (remainingSeconds <= 0) completeSession();
}

function startSession() {
  if (isRunning) return;
  isRunning = true;
  statusEl.textContent = "In progress";

  endTimestamp = Date.now() + remainingSeconds * 1000;
  tickSession();
  sessionTimer = setInterval(tickSession, 500);
  advanceBreathCycle();
}

function stopSession(markPaused = true) {
  if (!isRunning) return;
  isRunning = false;
  clearInterval(sessionTimer);
  clearTimeout(breathTimer);
  if (markPaused) statusEl.textContent = "Paused";
}

function resetSession() {
  stopSession(false);
  remainingSeconds = Number(minutesSelect.value) * 60;
  breathPhaseIndex = 0;
  statusEl.textContent = "Ready to begin";
  updateTimeDisplay();
  stopBreathCycle();
}

function initAudio() {
  if (!audioCtx) {
    audioCtx = new AudioContext();
    oscillator = audioCtx.createOscillator();
    gainNode = audioCtx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 147;
    gainNode.gain.value = 0.0001;
    oscillator.connect(gainNode).connect(audioCtx.destination);
    oscillator.start();
  }
}

function toggleAmbient() {
  initAudio();
  if (audioCtx.state === "suspended") audioCtx.resume();

  ambientEnabled = !ambientEnabled;
  const target = ambientEnabled ? 0.025 : 0.0001;
  gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
  gainNode.gain.linearRampToValueAtTime(target, audioCtx.currentTime + 0.4);
  toneBtn.textContent = ambientEnabled ? "Disable" : "Enable";
}

startBtn.addEventListener("click", startSession);
pauseBtn.addEventListener("click", () => stopSession(true));
resetBtn.addEventListener("click", resetSession);

minutesSelect.addEventListener("change", () => {
  if (isRunning) return;
  remainingSeconds = Number(minutesSelect.value) * 60;
  updateTimeDisplay();
});

patternSelect.addEventListener("change", () => {
  breathPhaseIndex = 0;
  if (isRunning) advanceBreathCycle();
});

toneBtn.addEventListener("click", toggleAmbient);

themeButtons.forEach((btn) => {
  btn.addEventListener("click", () => setTheme(btn.dataset.theme));
});

function init() {
  const stats = getStats();
  setTheme(stats.theme || "dawn");
  refreshStatsUI();
  updateTimeDisplay();
  randomQuote();
}

init();
