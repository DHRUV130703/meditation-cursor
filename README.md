# Stillpoint | Meditation Platform

A meditation platform with a **React** frontend and **Node/Express** backend. Run guided breath sessions, track streaks, and use themes and ambient tone.

## Revamped stack (React + Node)

- **Frontend**: React 19, Vite, JavaScript
- **Backend**: Node.js, Express, in-memory store (ready to swap for DB)
- **UI**: Same Stillpoint look (Cormorant Garamond + Space Grotesk, Dawn/Forest/Midnight themes)

### Quick start

1. **Backend** (port 4000):
   ```bash
   cd backend && npm install && npm run dev
   ```

2. **Frontend** (port 5173, proxies `/api` to backend):
   ```bash
   cd frontend && npm install && npm run dev
   ```

3. Open **http://localhost:5173**. Complete a session to log it to the API; insights stay in sync with localStorage and can be backed by the server later.

### API (backend)

- `GET /api/health` — health check
- `POST /api/sessions` — log a completed session  
  Body: `{ durationMinutes, pattern? }`  
  Optional header: `x-stillpoint-user` (anonymous ID)
- `GET /api/insights/summary` — returns `{ totalSessions, totalMinutes, streak }` for the user (identified by `x-stillpoint-user` or `anon`)

### Project layout

- `backend/` — Express server (`server.js`), in-memory sessions
- `frontend/` — Vite + React app; entry `src/main.jsx`, UI in `src/App.jsx`, styles in `src/styles.css`
- Root `index.html` / `styles.css` / `app.js` — legacy static prototype (unchanged)

---

## Legacy fullstack (Next.js + Prisma)

The repo also contains a Next.js app (App Router, TypeScript) with Prisma + Postgres, serverless API routes, and optional Redis/PostHog/Sentry. See existing `app/`, `prisma/`, and env docs for that setup.

## Notes

- Session completion in the React app POSTs to the Node backend and also updates local stats (streak, sessions done) in localStorage.
- Anonymous user ID is stored in `localStorage` (`stillpoint_user_id`) and sent as `x-stillpoint-user` when calling the API.
