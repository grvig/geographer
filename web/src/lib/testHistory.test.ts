import { afterEach, describe, expect, it, vi } from "vitest";
import { loadHistory, saveTest } from "./testHistory";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("test history", () => {
  it("keeps the last twenty totals in order", () => {
    for (let total = 1; total <= 22; total++) {
      saveTest(total, new Date(2026, 10, total));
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
    expect(saveTest(100)).toHaveLength(1);
  });
});
