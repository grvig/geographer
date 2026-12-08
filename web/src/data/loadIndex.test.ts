import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataError,
  loadAllIndexes,
  loadCountryIndex,
  pickRandomImage,
} from "./loadIndex";
import type { CountryIndex } from "./indexSchema";

const india: CountryIndex = {
  schema_version: 1,
  country: "IN",
  name: "India",
  bbox: [68.1, 6.7, 97.4, 35.5],
  images: ["101", "202", "303"],
  analysed: [],
  with_clues: [],
};

function stubFetch(status: number, body: unknown) {
  const response = new Response(JSON.stringify(body), { status });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadCountryIndex", () => {
  it("returns a valid index", async () => {
    stubFetch(200, india);
    await expect(loadCountryIndex("IN")).resolves.toEqual(india);
    expect(fetch).toHaveBeenCalledWith("/data/index/IN.json");
  });

  it("rejects an HTTP error", async () => {
    stubFetch(404, {});
    await expect(loadCountryIndex("XX")).rejects.toThrow(DataError);
  });

  it("rejects data in the wrong shape", async () => {
    stubFetch(200, { ...india, images: [] });
    await expect(loadCountryIndex("IN")).rejects.toThrow(/expected format/);
  });
});

describe("pickRandomImage", () => {
  it("maps the random number onto the image list", () => {
    expect(pickRandomImage(india, () => 0)).toBe("101");
    expect(pickRandomImage(india, () => 0.99)).toBe("303");
  });

  it("prefers analysed images when there are any", () => {
    const analysed = { ...india, analysed: ["404", "505"] };
    expect(pickRandomImage(analysed, () => 0)).toBe("404");
    expect(pickRandomImage(analysed, () => 0.99)).toBe("505");
  });

  it("lands on a photo with a clue most of the time", () => {
    const index = { ...india, analysed: ["404", "505"], with_clues: ["505"] };
    expect(pickRandomImage(index, () => 0)).toBe("505");
    const rolls = [0.8, 0];
    expect(pickRandomImage(index, () => rolls.shift()!)).toBe("404");
  });
});

describe("loadAllIndexes", () => {
  it("loads every country and leaves out one that fails", async () => {
    const list = {
      schema_version: 1,
      countries: [
        { code: "IN", name: "India", image_count: 3 },
        { code: "FR", name: "France", image_count: 0 },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("countries.json")) {
          return Response.json(list);
        }
        if (url.endsWith("IN.json")) {
          return Response.json(india);
        }
        return new Response("", { status: 404 });
      }),
    );
    const indexes = await loadAllIndexes();
    expect(indexes.map((index) => index.country)).toEqual(["IN"]);
  });
});
