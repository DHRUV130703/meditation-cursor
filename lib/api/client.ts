type ApiError = {
  error?: {
    message?: string;
  };
};

const DEVICE_KEY = "sp_device_fingerprint";
const TOKEN_KEY = "sp_auth_token";
const PROFILE_KEY = "sp_profile_id";

function getDeviceFingerprint(): string {
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing) {
    return existing;
  }
  const created = crypto.randomUUID();
  window.localStorage.setItem(DEVICE_KEY, created);
  return created;
}

function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

function setProfileId(profileId: string): void {
  window.localStorage.setItem(PROFILE_KEY, profileId);
}

async function parseJson(response: Response) {
  const body = (await response.json().catch(() => ({}))) as ApiError;
  if (!response.ok) {
    throw new Error(body.error?.message || `Request failed (${response.status})`);
  }
  return body as Record<string, unknown>;
}

async function fetchWithAuth(path: string, init?: RequestInit): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init?.headers || {});
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }
  return fetch(path, {
    ...init,
    credentials: "include",
    headers
  });
}

export async function ensureAnonymousProfile(): Promise<{ profileId: string }> {
  const deviceFingerprint = getDeviceFingerprint();
  const response = await fetch("/api/v1/profiles/anonymous", {
    method: "POST",
    credentials: "include",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({ deviceFingerprint })
  });
  const json = (await parseJson(response)) as { profileId: string; token: string };
  setToken(json.token);
  setProfileId(json.profileId);
  return { profileId: json.profileId };
}

export async function getMe(): Promise<{
  profileId: string;
  streak: number;
  totalSessions: number;
  totalMinutes: number;
  createdAt: string;
}> {
  const response = await fetchWithAuth("/api/v1/me");
  return (await parseJson(response)) as {
    profileId: string;
    streak: number;
    totalSessions: number;
    totalMinutes: number;
    createdAt: string;
  };
}

export async function postSession(input: {
  startedAt: string;
  endedAt: string;
  durationSec: number;
  breathPattern: string;
  presetName: string;
  theme: string;
  clientEventId: string;
}): Promise<{
  sessionId: string;
  streak: number;
  totalSessions: number;
  totalMinutes: number;
}> {
  const response = await fetchWithAuth("/api/v1/sessions", {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(input)
  });
  return (await parseJson(response)) as {
    sessionId: string;
    streak: number;
    totalSessions: number;
    totalMinutes: number;
  };
}

export async function getWeeklyInsights(): Promise<{
  days: Array<{ date: string; sessionCount: number; totalMinutes: number }>;
  currentStreak: number;
  bestStreak: number;
}> {
  const response = await fetchWithAuth("/api/v1/insights/weekly");
  return (await parseJson(response)) as {
    days: Array<{ date: string; sessionCount: number; totalMinutes: number }>;
    currentStreak: number;
    bestStreak: number;
  };
}
