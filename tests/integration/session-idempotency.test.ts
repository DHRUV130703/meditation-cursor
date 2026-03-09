import { beforeEach, describe, expect, it, vi } from "vitest";

type SessionRow = {
  id: string;
  profileId: string;
  clientEventId?: string | null;
  durationSec: number;
  startedAt: Date;
  endedAt: Date;
  breathPattern: string;
  presetName: string;
  theme: string;
  createdAt: Date;
};

const sessions: SessionRow[] = [];
const daily = new Map<string, { sessionCount: number; totalDurationSec: number }>();
let streak = { currentStreak: 0, bestStreak: 0 };

const profile = { id: "profile-1", timezone: "Asia/Kolkata" };

vi.mock("@/lib/prisma", () => {
  return {
    prisma: {
      profile: {
        findUnique: vi.fn().mockResolvedValue(profile),
        update: vi.fn().mockResolvedValue({})
      },
      $transaction: vi.fn(async (fn: (tx: any) => Promise<any>) => {
        const tx = {
          session: {
            findUnique: vi.fn(async ({ where }: any) => {
              const key = where.profileId_clientEventId;
              return (
                sessions.find(
                  (item) =>
                    item.profileId === key.profileId && item.clientEventId === key.clientEventId
                ) ?? null
              );
            }),
            create: vi.fn(async ({ data }: any) => {
              const created = {
                id: `s-${sessions.length + 1}`,
                ...data,
                createdAt: new Date()
              };
              sessions.push(created);
              return { id: created.id };
            }),
            aggregate: vi.fn(async () => ({
              _count: { _all: sessions.length },
              _sum: { durationSec: sessions.reduce((sum, item) => sum + item.durationSec, 0) }
            }))
          },
          dailyStat: {
            upsert: vi.fn(async ({ where, create, update }: any) => {
              const key = `${where.profileId_date.profileId}:${where.profileId_date.date
                .toISOString()
                .slice(0, 10)}`;
              const row = daily.get(key);
              if (row) {
                daily.set(key, {
                  sessionCount: row.sessionCount + update.sessionCount.increment,
                  totalDurationSec: row.totalDurationSec + update.totalDurationSec.increment
                });
              } else {
                daily.set(key, {
                  sessionCount: create.sessionCount,
                  totalDurationSec: create.totalDurationSec
                });
              }
            }),
            findMany: vi.fn(async () => {
              return [...daily.entries()].map(([key]) => ({
                date: new Date(`${key.split(":")[1]}T00:00:00.000Z`)
              }));
            })
          },
          streakSnapshot: {
            upsert: vi.fn(async ({ update }: any) => {
              streak = {
                currentStreak: update.currentStreak,
                bestStreak: update.bestStreak
              };
            })
          },
          profile: {
            update: vi.fn().mockResolvedValue({})
          }
        };
        return fn(tx);
      }),
      session: {
        aggregate: vi.fn(async () => ({
          _count: { _all: sessions.length },
          _sum: { durationSec: sessions.reduce((sum, item) => sum + item.durationSec, 0) }
        }))
      },
      streakSnapshot: {
        findUnique: vi.fn(async () => streak)
      }
    }
  };
});

describe("recordSessionAndRecomputeStreak", () => {
  beforeEach(() => {
    sessions.length = 0;
    daily.clear();
    streak = { currentStreak: 0, bestStreak: 0 };
  });

  it("does not duplicate same clientEventId", async () => {
    const { recordSessionAndRecomputeStreak } = await import("@/lib/services/session-service");

    const payload = {
      profileId: "profile-1",
      startedAt: "2026-03-05T10:00:00.000Z",
      endedAt: "2026-03-05T10:05:00.000Z",
      durationSec: 300,
      breathPattern: "4-4-6",
      presetName: "5 min",
      theme: "dawn",
      clientEventId: "f4fa5d46-b28a-4dd2-84c3-3dddb0495717"
    };

    await recordSessionAndRecomputeStreak(payload);
    const second = await recordSessionAndRecomputeStreak(payload);

    expect(sessions).toHaveLength(1);
    expect(second.totalSessions).toBe(1);
  });
});
