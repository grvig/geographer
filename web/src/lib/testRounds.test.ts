import { describe, expect, it } from "vitest";
import type { CountryIndex } from "../data/indexSchema";
import { analysedOnly, clueRounds, pickRounds } from "./testRounds";

function index(
  country: string,
  images: string[],
  analysed: string[] = [],
  withClues: string[] = [],
) {
  const value: CountryIndex = {
    schema_version: 1,
    country,
    name: country,
    bbox: [0, 0, 1, 1],
    images,
    analysed,
    with_clues: withClues,
  };
  return value;
}

// A repeatable stand-in for Math.random.
function sequence(...values: number[]) {
  let next = 0;
  return () => values[next++ % values.length]!;
}

describe("pickRounds", () => {
  it("picks five different photos, country first", () => {
    const indexes = [
      index("FR", ["1", "2", "3"], ["4"]),
      index("IN", ["5", "6", "7", "8", "9", "10"]),
    ];
    const rounds = pickRounds(indexes, Math.random);
    expect(rounds).toHaveLength(5);
    expect(new Set(rounds.map((round) => round.imageId)).size).toBe(5);
    // Country 0.0 -> FR, photo 0.9 -> the analysed one at the end.
    expect(pickRounds(indexes, sequence(0, 0.9), 1)).toEqual([
      { country: "FR", imageId: "4" },
    ]);
  });

  it("stops rather than looping when there aren't enough photos", () => {
    const rounds = pickRounds([index("FR", ["1", "2"]), index("IN", [])]);
    expect(rounds.map((round) => round.imageId).sort()).toEqual(["1", "2"]);
    expect(pickRounds([])).toEqual([]);
  });

  it("can keep to analysed photos with a clue", () => {
    const indexes = [
      index("FR", ["1", "2"], ["3", "4", "6"], ["3", "4"]),
      index("IN", ["5"], ["7"]),
    ];
    const pool = analysedOnly(indexes);
    expect(pool.map((each) => each.country)).toEqual(["FR"]);
    const ids = pickRounds(pool)
      .map((round) => round.imageId)
      .sort();
    expect(ids).toEqual(["3", "4"]);
  });

  it("practises a clue on the places it was found", () => {
    const sightings = {
      "fr-a": {
        count: 7,
        examples: ["1", "2", "3", "4", "5", "6", "7"].map((image) => ({
          country: "FR",
          image,
        })),
      },
    };
    const rounds = clueRounds(sightings, "fr-a");
    expect(rounds).toHaveLength(5);
    expect(new Set(rounds.map((round) => round.imageId)).size).toBe(5);
    expect(rounds.every((round) => round.country === "FR")).toBe(true);
    expect(clueRounds(sightings, "xx-none")).toEqual([]);
  });
});
