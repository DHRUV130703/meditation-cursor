const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// In-memory stores for now
let sessions = [];

// Simple anonymous profile middleware
app.use((req, res, next) => {
  let userId = req.header("x-stillpoint-user");
  if (!userId) {
    userId = "anon";
  }
  req.userId = userId;
  next();
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Log a completed session
app.post("/api/sessions", (req, res) => {
  const { durationMinutes, pattern } = req.body || {};
  if (!durationMinutes) {
    return res.status(400).json({ error: "durationMinutes is required" });
  }

  const session = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    userId: req.userId,
    durationMinutes: Number(durationMinutes),
    pattern: pattern || null,
    completedAt: new Date().toISOString(),
  };

  sessions.push(session);
  res.status(201).json(session);
});

// Basic insights summary
app.get("/api/insights/summary", (req, res) => {
  const userSessions = sessions.filter((s) => s.userId === req.userId);
  const totalSessions = userSessions.length;
  const totalMinutes = userSessions.reduce(
    (sum, s) => sum + (s.durationMinutes || 0),
    0
  );

  const byDay = {};
  for (const s of userSessions) {
    const day = s.completedAt.slice(0, 10);
    byDay[day] = (byDay[day] || 0) + 1;
  }

  const days = Object.keys(byDay).sort();
  let streak = 0;
  if (days.length > 0) {
    const today = new Date().toISOString().slice(0, 10);
    const daySet = new Set(days);

    let cursor = today;
    // Walk backwards from today counting consecutive days with sessions
    // until we hit a gap.
    while (daySet.has(cursor)) {
      streak += 1;
      const d = new Date(cursor);
      d.setDate(d.getDate() - 1);
      cursor = d.toISOString().slice(0, 10);
    }
  }

  res.json({
    totalSessions,
    totalMinutes,
    streak,
  });
});

app.listen(PORT, () => {
  console.log(`Stillpoint backend listening on http://localhost:${PORT}`);
});

