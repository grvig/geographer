import { afterEach, describe, expect, it, vi } from "vitest";
import { readFlag, writeFlag } from "./remember";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("remembered flags", () => {
  it("round-trips and falls back when unset", () => {
    expect(readFlag("x", true)).toBe(true);
    writeFlag("x", false);
    expect(readFlag("x", true)).toBe(false);
  });

  it("quietly forgets when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => writeFlag("x", true)).not.toThrow();
    expect(readFlag("x", false)).toBe(false);
  });
});
