import { afterEach, describe, expect, it, vi } from "vitest";
import {
  countryAverages,
  loadHistory,
  playedDaily,
  saveTest,
} from "./testHistory";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("test history", () => {
  it("keeps the last twenty totals in order", () => {
    for (let total = 1; total <= 22; total++) {
      saveTest({ total, rounds: [] }, new Date(2026, 10, total));
    }
    const kept = loadHistory();
    expect(kept).toHaveLength(20);
    expect(kept[0]!.total).toBe(3);
    expect(kept.at(-1)!.total).toBe(22);
  });

  it("starts afresh when storage holds junk or refuses", () => {
    localStorage.setItem("geographer.test-history.v1", "{not json");
    expect(loadHistory()).toEqual([]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(saveTest({ total: 100, rounds: [] })).toHaveLength(1);
  });

  it("keeps each round's country and points, and reads older entries", () => {
    localStorage.setItem(
      "geographer.test-history.v1",
      JSON.stringify([{ at: "2026-11-01T00:00:00Z", total: 9000 }]),
    );
    const rounds = [{ country: "FR", points: 5000 }];
    const saved = saveTest({ total: 5000, rounds });
    expect(saved[0]!.rounds).toEqual([]);
    expect(loadHistory()[1]!.rounds).toEqual(rounds);
  });

  it("averages points per country, weakest first", () => {
    const tests = [
      {
        at: "a",
        total: 0,
        rounds: [
          { country: "FR", points: 5000 },
          { country: "BR", points: 1000 },
        ],
      },
      { at: "b", total: 0, rounds: [{ country: "FR", points: 3000 }] },
      { at: "c", total: 7000, rounds: [] },
    ];
    expect(countryAverages(tests)).toEqual([
      { country: "BR", rounds: 1, average: 1000 },
      { country: "FR", rounds: 2, average: 4000 },
    ]);
  });

  it("knows whether a day's daily test was played", () => {
    saveTest({ total: 12000, rounds: [], daily: "2026-12-02" });
    saveTest({ total: 9000, rounds: [] });
    expect(playedDaily("2026-12-02")?.total).toBe(12000);
    expect(playedDaily("2026-12-03")).toBeUndefined();
  });
});
