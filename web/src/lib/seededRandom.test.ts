import { describe, expect, it } from "vitest";
import { seededRandom, todayUtc } from "./seededRandom";

function take(random: () => number, count: number) {
  return Array.from({ length: count }, () => random());
}

describe("seededRandom", () => {
  it("repeats for a seed and differs between seeds", () => {
    const first = take(seededRandom("2026-12-02"), 5);
    expect(take(seededRandom("2026-12-02"), 5)).toEqual(first);
    expect(take(seededRandom("2026-12-03"), 5)).not.toEqual(first);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it("spreads its values across the range", () => {
    const values = take(seededRandom("spread"), 1000);
    const low = values.filter((value) => value < 0.5).length;
    expect(low).toBeGreaterThan(400);
    expect(low).toBeLessThan(600);
  });
});

describe("todayUtc", () => {
  it("names the UTC day", () => {
    expect(todayUtc(new Date("2026-12-02T23:30:00-05:00"))).toBe("2026-12-03");
  });
});
