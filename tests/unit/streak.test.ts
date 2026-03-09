import { describe, expect, it } from "vitest";
import { computeStreakFromDateKeys } from "@/lib/utils/streak";
import { validateDuration } from "@/lib/services/session-service";

describe("computeStreakFromDateKeys", () => {
  it("counts same-day and consecutive sessions correctly", () => {
    const today = new Date("2026-03-05T10:00:00.000Z");
    const result = computeStreakFromDateKeys(
      ["2026-03-05", "2026-03-04", "2026-03-04", "2026-03-03"],
      today,
      "Asia/Kolkata"
    );
    expect(result.currentStreak).toBe(3);
    expect(result.bestStreak).toBe(3);
  });

  it("resets current streak when there is a gap", () => {
    const today = new Date("2026-03-05T10:00:00.000Z");
    const result = computeStreakFromDateKeys(["2026-03-02", "2026-02-28"], today, "Asia/Kolkata");
    expect(result.currentStreak).toBe(0);
    expect(result.bestStreak).toBe(1);
  });
});

describe("validateDuration", () => {
  it("throws for end before start", () => {
    expect(() =>
      validateDuration(new Date("2026-03-05T10:00:00.000Z"), new Date("2026-03-05T09:59:00.000Z"), 60)
    ).toThrow("after start");
  });

  it("throws when duration mismatch is too large", () => {
    expect(() =>
      validateDuration(new Date("2026-03-05T10:00:00.000Z"), new Date("2026-03-05T10:05:00.000Z"), 30)
    ).toThrow("Duration mismatch");
  });
});
