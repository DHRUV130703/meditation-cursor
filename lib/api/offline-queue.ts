import { postSession } from "@/lib/api/client";

const QUEUE_KEY = "sp_offline_session_queue";
const MAX_RETRIES = 5;

type QueuedSession = {
  startedAt: string;
  endedAt: string;
  durationSec: number;
  breathPattern: string;
  presetName: string;
  theme: string;
  clientEventId: string;
  attempts: number;
  nextAttemptAt: number;
};

function readQueue(): QueuedSession[] {
  const raw = window.localStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedSession[];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedSession[]): void {
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function enqueueSession(item: Omit<QueuedSession, "attempts" | "nextAttemptAt">): void {
  const queue = readQueue();
  queue.push({
    ...item,
    attempts: 0,
    nextAttemptAt: Date.now()
  });
  writeQueue(queue);
}

export async function flushOfflineQueue(): Promise<void> {
  const queue = readQueue();
  if (queue.length === 0) return;

  const now = Date.now();
  const remaining: QueuedSession[] = [];

  for (const item of queue) {
    if (item.nextAttemptAt > now) {
      remaining.push(item);
      continue;
    }
    try {
      await postSession(item);
    } catch {
      const nextAttempts = item.attempts + 1;
      if (nextAttempts < MAX_RETRIES) {
        remaining.push({
          ...item,
          attempts: nextAttempts,
          nextAttemptAt: now + 2 ** nextAttempts * 1000
        });
      }
    }
  }

  writeQueue(remaining);
}
